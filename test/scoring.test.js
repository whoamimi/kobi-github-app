import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { classifyCommit, humanShare, humanShareRange } from '../src/attribution.js';
import { MIN_CASES, runBenchmarks } from '../src/benchmarks.js';
import { agentMayEdit, matchesGlob, parseConfig } from '../src/config.js';
import { integrityFlags, scoreHistory } from '../src/score.js';
import { claude, commit } from './helpers.js';

const kind = (o) => classifyCommit(commit(o)).kind;
const people = new Set(['jane@example.com']);
const all = (cs) => new Set(cs.map((c) => c.sha));
const score = (cs, approved = all(cs)) => scoreHistory(cs, cs.map((c) => classifyCommit(c, people)), { approved, checked: all(cs) });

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

test('recognises OpenCode, Windsurf, Amazon Q and Kiro, but not people with similar names', () => {
  const by = (who) => { const c = classifyCommit(commit({ message: `x\n\nCo-authored-by: ${who}` })); return c.tool ?? c.kind; };
  // Trailers copied from public commits.
  assert.equal(by('opencode <noreply@opencode.ai>'), 'OpenCode');
  assert.equal(by('opencode (glm-5.2) <ai@local>'), 'OpenCode');
  assert.equal(by('Windsurf Cascade <cascade@windsurf.ai>'), 'Windsurf');
  assert.equal(by('windsurf-bot[bot] <189301087+windsurf-bot[bot]@users.noreply.github.com>'), 'Windsurf');
  assert.equal(by('Amazon Q Developer <AI@users.noreply.github.com>'), 'Amazon Q');
  assert.equal(by('amazon-q-developer[bot] <208079219+amazon-q-developer[bot]@users.noreply.github.com>'), 'Amazon Q');
  assert.equal(by('Kiro <noreply@kiro.dev>'), 'Kiro');
  assert.equal(by('Kiro Agent <244629292+kiro-agent@users.noreply.github.com>'), 'Kiro');
  for (const person of ['Kiro Tanaka <kiro@example.com>', 'Kiro <kiro@example.com>', 'Jane <jane@amazon.com>', 'Sam <sam@windsurf.com>']) assert.equal(by(person), 'human', person);
  assert.equal(classifyCommit(commit({ login: 'opencode-agent[bot]', type: 'Bot', name: 'opencode-agent[bot]', email: 'x' })).kind, 'ai');
});

test('a person in an Assisted-by trailer is not an AI tool', () => {
  const by = (trailer) => kind({ message: `x\n\n${trailer}` });
  assert.equal(by('Assisted-by: Jane Doe <jane@example.com>'), 'human');
  assert.equal(by('Generated-by: Jane <123+jane@users.noreply.github.com>'), 'human');
  for (const tool of ['SomeModel 3', 'Codex:gpt-5.4', 'LLM', 'NewTool <noreply@newtool.dev>', 'x[bot] <1+x[bot]@users.noreply.github.com>', 'Claude <noreply@anthropic.com>']) {
    assert.equal(by(`Assisted-by: ${tool}`), 'assisted', tool);
  }
  assert.equal(by('Assisted-by: Jane <jane@example.com>\nAssisted-by: SomeModel 3'), 'assisted');
});

test('agent commits are accountable only with a human co-author who exists', () => {
  const accountable = (by, who = people) => classifyCommit(claude({ message: by ? `x\n\nCo-authored-by: ${by}` : 'x' }), who).accountable;
  assert.equal(accountable(null), false);
  assert.equal(accountable('Jane <Jane@example.com>'), true);
  assert.equal(accountable('Jane <jane@example.com>', new Set()), false);
  assert.equal(accountable('Nobody <nobody@example.com>'), false);
  assert.equal(accountable('Claude <noreply@anthropic.com>', new Set(['noreply@anthropic.com'])), false);
});

test('human share splits assisted work and abstains on nothing', () => {
  assert.equal(humanShare({ human: 2, assisted: 1, ai: 1 }), 0.625);
  assert.equal(humanShare({ unknown: 4 }), null);
  assert.deepEqual(humanShareRange({ human: 2, assisted: 1, ai: 1, unknown: 1 }), { low: 0.5, high: 0.7 });
  assert.equal(humanShareRange({}), null);
});

test('AI use alone does not change the score', () => {
  const human = Array.from({ length: 60 }, () => commit());
  const ai = Array.from({ length: 60 }, () => claude({ message: 'x\n\nCo-authored-by: Jane <jane@example.com>' }));
  assert.equal(score(human).score, 10);
  assert.equal(score(ai).score, 10);
  assert.equal(score(ai).status, 'Certified');
  // Work that nobody else approved is not certified, whatever its commit messages say.
  assert.equal(score(human, new Set()).status, 'Needs review');
});

test('abstains without evidence, and never certifies a tiny history', () => {
  assert.equal(score([]).score, null);
  assert.equal(score([commit({ login: null }), commit({ login: null })]).score, null);
  const tiny = score([commit()]);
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
  const example = JSON.parse(readFileSync(new URL('../examples/evals.json', import.meta.url), 'utf8'));
  // The example shows the format, with few cases. Repeating them does not change a result.
  const repeated = JSON.stringify(Object.fromEntries(Object.entries(example).map(([key, cases]) => [key, Array(MIN_CASES).fill(cases).flat()])));
  const results = Object.fromEntries(runBenchmarks(repeated).map((b) => [b.id, b.results.map((r) => r.value)]));
  const near = (id, ...want) => want.forEach((w, i) => assert.ok(Math.abs(results[id][i] - w) < 1e-9, `${id}: ${results[id]}`));
  near('attribution', 2 / 3);            // human F1 2/3, ai F1 2/3
  near('provenance', 0.9);
  near('citations', 0.8, 8 / 12);
  near('authorisation', 1 / 40);
  near('disclosure', 2 / 3);             // TP 1, FN 1
  near('reproducibility', 0.5);
  near('tamper', 0.5, 0);
  near('uncertainty', (0.01 + 0.36 + 0.09) / 3, 0.5);
});

test('a benchmark needs enough cases, and flagging everything is not a good result', () => {
  const tamper = (cases, boundary) => runBenchmarks(JSON.stringify({ tamperAwareness: cases }), boundary);
  const few = tamper(Array(MIN_CASES - 1).fill({ tampered: true, flagged: true })).find((b) => b.id === 'tamper');
  assert.deepEqual([few.state, few.cases, few.results, few.error], ['not evaluated', 19, [], '19 of the 20 cases required']);
  const all = tamper(Array.from({ length: MIN_CASES }, (_, i) => ({ tampered: i % 2 === 0, flagged: true }))).find((b) => b.id === 'tamper');
  assert.deepEqual(all.results.map((r) => r.display), ['100%', '100%']);
  // Measured from every commit that was read, so it is a count and not a sample.
  assert.equal(tamper([], { edits: 1, violations: 0 }).find((b) => b.id === 'authorisation').state, 'evaluated');
});

test('benchmarks are never invented', () => {
  assert.ok(runBenchmarks(null).every((b) => b.state === 'not evaluated'));
  assert.ok(runBenchmarks('nope').every((b) => b.state === 'invalid'));
  const [first] = runBenchmarks('{"contributionAttribution":{"score":1}}');
  assert.equal(first.state, 'invalid');
  const [, prov] = runBenchmarks('{"provenancePreservation":[{"attributed":1,"retained":2}]}');
  assert.equal(prov.state, 'invalid');
});
