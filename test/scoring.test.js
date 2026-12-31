import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { classifyCommit, humanShare } from '../src/attribution.js';
import { runBenchmarks } from '../src/benchmarks.js';
import { agentMayEdit, matchesGlob, parseConfig } from '../src/config.js';
import { integrityFlags, scoreHistory, viaPullRequest } from '../src/score.js';
import { claude, commit } from './helpers.js';

const kind = (o) => classifyCommit(commit(o)).kind;
const score = (cs) => scoreHistory(cs, cs.map(classifyCommit));

test('classifies commits from declared evidence', () => {
  assert.equal(kind({}), 'human');
  assert.equal(kind({ login: null }), 'unknown');
  assert.equal(kind({ parents: ['a', 'b'] }), 'merge');
  assert.equal(kind({ login: 'dependabot[bot]', type: 'Bot', name: 'dependabot[bot]' }), 'automation');
  assert.equal(classifyCommit(claude()).kind, 'ai');
  assert.equal(kind({ login: 'Copilot', type: 'Bot', name: 'copilot-swe-agent[bot]', email: '198982749+Copilot@users.noreply.github.com' }), 'ai');
  assert.equal(kind({ message: 'x\n\nCo-Authored-By: Claude Opus 5 <noreply@anthropic.com>' }), 'assisted');
  assert.equal(kind({ message: 'x\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)' }), 'assisted');
  assert.equal(kind({ message: 'x\n\nAssisted-by: SomeModel 3' }), 'assisted');
  assert.equal(kind({ name: 'Jane (aider)' }), 'assisted');
});

test('an agent committing through a bot account is still an agent', () => {
  const bot = { login: 'github-actions[bot]', type: 'Bot', name: 'github-actions[bot]', email: 'x[bot]@users.noreply.github.com' };
  const c = classifyCommit(commit({ ...bot, message: 'x\n\nCo-authored-by: Claude <noreply@anthropic.com>' }));
  assert.deepEqual([c.kind, c.tool, c.accountable], ['ai', 'Claude', false]);
  assert.equal(kind({ ...bot, message: 'x\n\nGenerated with [Claude Code](https://claude.com)' }), 'ai');
  assert.equal(kind({ ...bot, message: 'x\n\nGenerated-by: release-script' }), 'automation');
});

test('does not mistake people or prose for AI tools', () => {
  assert.equal(kind({ name: 'Claude Monet', email: 'claude@monet.fr', login: 'cmonet' }), 'human');
  assert.equal(kind({ message: 'x\n\nCo-authored-by: Claude Monet <claude@monet.fr>' }), 'human');
  assert.equal(kind({ message: 'Document code generated with Cursor pagination' }), 'human');
});

test('agent commits are accountable only with a human co-author', () => {
  assert.equal(classifyCommit(claude()).accountable, false);
  assert.equal(classifyCommit(claude({ message: 'x\n\nCo-authored-by: Jane <jane@example.com>' })).accountable, true);
  assert.equal(classifyCommit(claude({ message: 'x\n\nCo-authored-by: Claude <noreply@anthropic.com>' })).accountable, false);
});

test('human share splits assisted work and abstains on nothing', () => {
  assert.equal(humanShare({ human: 2, assisted: 1, ai: 1 }), 0.625);
  assert.equal(humanShare({ unknown: 4 }), null);
});

test('finds commits that arrived through pull requests', () => {
  const cs = [
    commit({ sha: 'm', message: 'Merge pull request #4 from x/y', parents: ['b', 'f2'] }),
    commit({ sha: 'f2', parents: ['f1'] }), commit({ sha: 'f1', parents: ['a'] }),
    commit({ sha: 'b', message: 'Squashed (#3)', parents: ['a'] }), commit({ sha: 'a', parents: [] })
  ];
  assert.deepEqual([...viaPullRequest(cs)].sort(), ['b', 'f1', 'f2']);
});

test('AI use alone does not change the score', () => {
  const human = Array.from({ length: 60 }, () => commit({ message: 'x (#1)' }));
  const ai = Array.from({ length: 60 }, () => claude({ message: 'x (#1)\n\nCo-authored-by: Jane <jane@example.com>' }));
  assert.equal(score(human).score, 10);
  assert.equal(score(ai).score, 10);
  assert.equal(score(ai).status, 'Certified');
});

test('abstains without evidence, and never certifies a tiny history', () => {
  assert.equal(score([]).score, null);
  assert.equal(score([commit({ login: null }), commit({ login: null })]).score, null);
  const tiny = score([commit({ message: 'x (#1)' })]);
  assert.equal(tiny.score, 10);
  assert.equal(tiny.status, 'Needs review');
});

test('flags contradictory records but not unsigned ones', () => {
  assert.equal(integrityFlags([commit({ verified: false, reason: 'unsigned' })]).length, 0);
  assert.equal(integrityFlags([commit({ verified: false, reason: 'invalid' })]).length, 1);
  assert.equal(integrityFlags([commit({ authored: '2027-01-01T00:00:00Z' })]).length, 1);
});

test('globs and agent policy', () => {
  assert.ok(matchesGlob('docs/a/b.md', 'docs/**'));
  assert.ok(matchesGlob('a.md', '**/*.md'));
  assert.ok(!matchesGlob('docs/a/b.md', 'docs/*.md'));
  assert.ok(!matchesGlob('docsXa', 'docs.a'));
  const { agents } = parseConfig('{"agents":{"allow":["**"],"deny":["data/**"]}}');
  assert.ok(agentMayEdit('src/a.js', agents));
  assert.ok(!agentMayEdit('data/a.csv', agents));
  assert.ok(!agentMayEdit('.kobi/config.json', agents));
  assert.ok(!agentMayEdit('.kobi/evals.json', agents));
  for (const bad of ['{', '[]', '{"agents":{}}', '{"publicBadge":"yes"}', '{"agents":{"deny":["*a*a*a*a*a*a*a"]}}']) assert.throws(() => parseConfig(bad));
});

test('benchmark metrics match hand-computed values', () => {
  const results = Object.fromEntries(runBenchmarks(readFileSync(new URL('../examples/evals.json', import.meta.url), 'utf8')).map((b) => [b.id, b.results.map((r) => r.value)]));
  const near = (id, ...want) => want.forEach((w, i) => assert.ok(Math.abs(results[id][i] - w) < 1e-9, `${id}: ${results[id]}`));
  near('attribution', 2 / 3);            // human F1 2/3, ai F1 2/3
  near('provenance', 0.9);
  near('citations', 0.8, 8 / 12);
  near('authorisation', 1 / 40);
  near('disclosure', 2 / 3);             // TP 1, FN 1
  near('reproducibility', 0.5);
  near('tamper', 0.5);
  near('uncertainty', (0.01 + 0.36 + 0.09) / 3, 0.5);
});

test('benchmarks are never invented', () => {
  assert.ok(runBenchmarks(null).every((b) => b.state === 'not evaluated'));
  assert.ok(runBenchmarks('nope').every((b) => b.state === 'invalid'));
  const [first] = runBenchmarks('{"contributionAttribution":{"score":1}}');
  assert.equal(first.state, 'invalid');
  const [, prov] = runBenchmarks('{"provenancePreservation":[{"attributed":1,"retained":2}]}');
  assert.equal(prov.state, 'invalid');
});
