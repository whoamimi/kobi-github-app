import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp, parseRepo } from '../src/app.js';
import { appEnv, claude, commit, delivery, fakeGitHub } from './helpers.js';

const quiet = { error() {} };
const get = (app, path) => app(new Request(`https://kobi.test${path}`));
const history = () => [...Array.from({ length: 12 }, () => commit({ message: 'x (#1)' })), claude({ message: 'y (#2)' })];

test('parses the ways people write a repository', () => {
  for (const s of ['acme/notes', 'github.com/acme/notes', 'https://github.com/acme/notes/tree/main?x#y', 'git@github.com:acme/notes.git', ' https://www.github.com/acme/notes.git ']) {
    assert.deepEqual(parseRepo(s), { owner: 'acme', repo: 'notes' }, s);
  }
  for (const s of ['', 'acme', 'https://evil.test/acme/notes', 'acme/..', '../notes', 'acme/<b>', null]) assert.equal(parseRepo(s), null, s);
});

test('lookup form redirects, and explains bad input safely', async () => {
  const app = createApp({ fetch: fakeGitHub().fetch });
  const ok = await get(app, '/audit?repo=https://github.com/acme/notes');
  assert.equal(ok.headers.get('location'), '/c/acme/notes');
  const bad = await get(app, '/audit?repo=%22%3E%3Cscript%3E');
  assert.equal(bad.status, 400);
  assert.ok(!(await bad.text()).includes('"><script>'));
});

test('serves certificate, JSON and badges, auditing once', async () => {
  const { fetch, state } = fakeGitHub({ commits: history() });
  const app = createApp({ fetch });
  const [page, badge] = await Promise.all([get(app, '/c/acme/notes'), get(app, '/badge/acme/notes.svg')]);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /acme\/notes/);
  assert.match(badge.headers.get('content-type'), /svg/);
  assert.match(await badge.text(), /92% human/);
  const report = await (await get(app, '/api/audit/ACME/notes')).json();
  assert.equal(report.counts.human, 12);
  assert.equal(report.counts.ai, 1);
  assert.match(await (await get(app, '/badge/acme/notes/tamper.svg')).text(), /Not evaluated/);
  assert.equal(state.calls.filter((c) => c === '/repos/acme/notes').length, 1);
});

test('private repositories look missing until they opt in', async () => {
  const gh = fakeGitHub({ commits: history(), isPrivate: true, installed: true });
  const closed = createApp({ fetch: gh.fetch, env: appEnv });
  assert.equal((await get(closed, '/c/acme/notes')).status, 404);
  assert.match(await (await get(closed, '/badge/acme/notes.svg')).text(), /REPOSITORY NOT FOUND/);
  gh.state.files['.kobi/config.json'] = '{"publicBadge":true}';
  assert.equal((await get(createApp({ fetch: gh.fetch, env: appEnv }), '/c/acme/notes')).status, 200);
});

test('serves the last report through an outage, but not once access is gone', async () => {
  let time = Date.parse('2026-12-10');
  const { fetch, state } = fakeGitHub({ commits: history() });
  const app = createApp({ fetch, now: () => time, log: quiet });
  await get(app, '/c/acme/notes');
  time += 11 * 60e3;
  state.fail = { status: 403, headers: { 'x-ratelimit-remaining': '0' } };
  assert.equal((await get(app, '/c/acme/notes')).status, 200);
  state.fail = { status: 404 };
  assert.equal((await get(app, '/c/acme/notes')).status, 404);
  const fresh = createApp({ fetch: fakeGitHub({ fail: { status: 429 } }).fetch, log: quiet });
  assert.equal((await get(fresh, '/c/acme/notes')).status, 503);
});

test('an empty repository gets an abstention, not a score', async () => {
  const report = await (await get(createApp({ fetch: fakeGitHub().fetch }), '/api/audit/acme/notes')).json();
  assert.equal(report.score, null);
});

test('escapes repository-controlled text', async () => {
  const x = '<img src=x onerror=alert(1)>';
  const commits = [commit({ message: `x\n\nAssisted-by: ${x}`, files: [{ filename: `${x}.md`, changes: 1 }] })];
  const page = await (await get(createApp({ fetch: fakeGitHub({ commits }).fetch }), '/c/acme/notes')).text();
  assert.ok(!page.includes('<img src=x'));
});

test('webhook rejects unsigned and wrongly signed deliveries', async () => {
  const { fetch, state } = fakeGitHub({ commits: history() });
  const app = createApp({ fetch, env: appEnv });
  assert.equal((await app(delivery('push', { ref: 'refs/heads/main' }, 'wrong'))).status, 401);
  assert.equal((await app(new Request('https://kobi.test/webhooks/github', { method: 'POST', body: '{}' }))).status, 401);
  assert.equal(state.calls.length, 0);
  assert.equal((await createApp({ fetch })(delivery('push', {}))).status, 503);
});

test('a push refreshes the cache and posts a provenance check', async () => {
  const { fetch, state } = fakeGitHub({ commits: history(), installed: true, isPrivate: true });
  const app = createApp({ fetch, env: appEnv });
  assert.equal((await app(delivery('push', { ref: 'refs/heads/main' }))).status, 200);
  assert.equal(state.checks[0].name, 'Kobi / provenance');
  assert.equal(state.checks[0].head_sha, state.commits[0].sha);
  assert.match(state.checks[0].output.title, /Human 92% · AI 8%/);
  await app(delivery('push', { ref: 'refs/heads/feature' }));
  assert.equal(state.checks.length, 1);
});

const pr = (pull, files) => async () => {
  const gh = fakeGitHub({ pull, files, installed: true });
  const app = createApp({ fetch: gh.fetch, env: appEnv });
  const res = await app(delivery('pull_request', { action: 'opened', pull_request: { number: 5, head: { sha: 'head' }, base: { ref: 'base', sha: 'old' } } }));
  assert.equal(res.status, 200);
  return gh.state.checks[0];
};
const policy = '{"agents":{"allow":["docs/**"]}}';

test('pull request checks enforce the base branch policy on AI commits', async () => {
  const outside = [{ filename: 'src/x.js', status: 'modified' }];
  assert.equal((await pr([claude()], { '.kobi/config.json@refs/heads/base': policy })()).conclusion, 'success');
  assert.equal((await pr([commit({ files: outside })], { '.kobi/config.json@refs/heads/base': policy })()).conclusion, 'success');
  // The head loosens the policy; the base must still win.
  const bad = await pr([claude({ files: outside })], { '.kobi/config.json@refs/heads/base': policy, '.kobi/config.json@head': '{"agents":{"allow":["**"]}}' })();
  assert.equal(bad.conclusion, 'failure');
  assert.match(bad.output.summary, /src\/x\.js/);
  const renamed = await pr([claude({ files: [{ filename: 'docs/x.js', previous_filename: 'src/x.js', status: 'renamed' }] })], { '.kobi/config.json@refs/heads/base': policy })();
  assert.equal(renamed.conclusion, 'failure');
  // The base branch tightened its policy after the pull request opened.
  const tightened = { '.kobi/config.json@old': '{"agents":{"allow":["**"]}}', '.kobi/config.json@refs/heads/base': policy };
  assert.equal((await pr([claude({ files: outside })], tightened)()).conclusion, 'failure');
  assert.equal((await pr([claude()], {})()).conclusion, 'neutral');
  assert.equal((await pr([claude()], { '.kobi/config.json@refs/heads/base': '{' })()).conclusion, 'failure');
});

test('the Vercel entry point serves the app', async () => {
  const { default: entry } = await import('../api/index.js');
  assert.equal((await entry.fetch(new Request('https://kobi.test/healthz'))).status, 200);
});

test('support and privacy pages show an escaped contact address', async () => {
  const app = createApp({ env: { SUPPORT_EMAIL: 'help@kobi.test"><b>' } });
  for (const path of ['/support', '/privacy']) {
    const page = await get(app, path);
    assert.equal(page.status, 200);
    const body = await page.text();
    assert.match(body, /help@kobi\.test/);
    assert.ok(!body.includes('"><b>'));
    if (path === '/privacy') assert.match(body, /change or cancel a plan/);
  }
});

test('Marketplace plan changes are logged', async () => {
  const lines = [];
  const app = createApp({ fetch: fakeGitHub().fetch, env: appEnv, log: { ...quiet, info: (l) => lines.push(l) } });
  const res = await app(delivery('marketplace_purchase', { action: 'cancelled', repository: undefined, installation: undefined, marketplace_purchase: { account: { login: 'acme' }, plan: { name: 'Free' } } }));
  assert.equal(res.status, 200);
  assert.deepEqual(lines, ['Marketplace plan cancelled: acme (Free)']);
});

test('a pull request too large to check in full fails closed', async () => {
  const base = { '.kobi/config.json@refs/heads/base': policy };
  const files = Array.from({ length: 300 }, (_, i) => ({ filename: `docs/${i}.md`, status: 'modified' }));
  const check = await pr([claude({ files })], base)();
  assert.equal(check.conclusion, 'failure');
  assert.match(check.output.title, /Too large/);
  // Size alone is no reason to fail when no AI commit is involved.
  assert.equal((await pr([commit({ files })], base)()).conclusion, 'success');
});

test('"Re-run all checks" repeats the checks for that commit', async () => {
  const { fetch, state } = fakeGitHub({ commits: history(), pull: [claude()], installed: true });
  const app = createApp({ fetch, env: appEnv });
  const suite = (head_branch, pull_requests) => app(delivery('check_suite', { action: 'rerequested', check_suite: { head_branch, pull_requests } }));
  await suite('main', []);
  await suite('feature', [{ number: 5, head: { sha: 'head' }, base: { ref: 'base', sha: 'old' } }]);
  await suite('feature', []);
  assert.deepEqual(state.checks.map((c) => c.name), ['Kobi / provenance', 'Kobi / agent boundary']);
});

test('a suspended installation does not break public certificates', async () => {
  const gh = fakeGitHub({ commits: history(), installed: true, suspended: true });
  assert.equal((await get(createApp({ fetch: gh.fetch, env: appEnv }), '/c/acme/notes')).status, 200);
});

test('reports older than a day are dropped, even through an outage', async () => {
  let time = Date.parse('2026-12-10');
  const { fetch, state } = fakeGitHub({ commits: history() });
  const app = createApp({ fetch, now: () => time, log: quiet });
  await get(app, '/c/acme/notes');
  time += 25 * 3600e3;
  state.fail = { status: 500 };
  assert.equal((await get(app, '/c/acme/notes')).status, 502);
});

test('re-runs find the pull request when it comes from a fork', async () => {
  const others = Array.from({ length: 100 }, (_, i) => ({ number: 100 + i, head: { sha: `other${i}` }, base: { ref: 'base' } }));
  const { fetch, state } = fakeGitHub({ pull: [claude()], openPulls: [...others, { number: 5, head: { sha: 'forked' }, base: { ref: 'base' } }], installed: true });
  const app = createApp({ fetch, env: appEnv });
  const run = (head_sha) => app(delivery('check_run', { action: 'rerequested', check_run: { name: 'Kobi / agent boundary', head_sha, pull_requests: [] } }));
  await run('forked');
  await app(delivery('check_suite', { action: 'rerequested', check_suite: { head_branch: null, head_sha: 'forked', pull_requests: [] } }));
  assert.deepEqual(state.checks.map((c) => [c.name, c.head_sha]), Array(2).fill(['Kobi / agent boundary', 'forked']));
  assert.equal((await (await run('closed')).json()).result, 'ignored');
  assert.equal(state.checks.length, 2);
});
