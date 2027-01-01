import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApp, parseRepo } from '../src/app.js';
import { appEnv, claude, commit, delivery, fakeGitHub, merged, review } from './helpers.js';

const quiet = { error() {} };
/** An app whose webhook replies resolve once the background audits have finished. */
function hookApp(options) {
  const jobs = [];
  const app = createApp({ env: appEnv, ...options, background: (p) => jobs.push(p) });
  return async (req) => { const res = await app(req); await Promise.all(jobs); return res; };
}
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
  assert.match(await badge.text(), />5\.0\/10 · 92% human \(declared\)</);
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
  assert.match(await (await get(closed, '/badge/acme/notes.svg')).text(), />Repository not found</);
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
  const app = hookApp({ fetch });
  assert.equal((await app(delivery('push', { ref: 'refs/heads/main', after: state.commits[0].sha }))).status, 202);
  assert.equal(state.checks[0].status, 'completed');
  assert.equal(state.checks[0].name, 'Kobi / provenance');
  assert.equal(state.checks[0].head_sha, state.commits[0].sha);
  assert.match(state.checks[0].output.title, /Human 92% · AI 8% \(declared\)/);
  await app(delivery('push', { ref: 'refs/heads/feature' }));
  assert.equal(state.checks.length, 1);
});

const pr = (pull, files) => async () => {
  const gh = fakeGitHub({ pull, files, installed: true });
  const app = hookApp({ fetch: gh.fetch });
  const res = await app(delivery('pull_request', { action: 'opened', pull_request: { number: 5, head: { sha: 'head' }, base: { ref: 'base', sha: 'old' } } }));
  assert.equal(res.status, 202);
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
    if (path === '/privacy') assert.match(body, /changes or cancels a plan/);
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
  const app = hookApp({ fetch });
  const suite = (head_branch, pull_requests) => app(delivery('check_suite', { action: 'rerequested', check_suite: { head_branch, head_sha: 'sha', pull_requests } }));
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
  const app = hookApp({ fetch });
  const run = (head_sha) => app(delivery('check_run', { action: 'rerequested', check_run: { name: 'Kobi / agent boundary', head_sha, pull_requests: [] } }));
  await run('forked');
  await app(delivery('check_suite', { action: 'rerequested', check_suite: { head_branch: null, head_sha: 'forked', pull_requests: [] } }));
  assert.deepEqual(state.checks.map((c) => [c.name, c.head_sha]), Array(2).fill(['Kobi / agent boundary', 'forked']));
  assert.equal((await (await run('closed')).json()).result, 'ignored');
  assert.equal(state.checks.length, 2);
});

test('webhooks are answered before the audit, and a failed audit shows on the check', async () => {
  const { fetch, state } = fakeGitHub({ pull: [claude()], installed: true });
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let broken = false;
  const slow = async (url, init) => {
    if (url.includes('/pulls/5/commits')) { await held; if (broken) return new Response('{}', { status: 500 }); }
    return fetch(url, init);
  };
  const jobs = [];
  const app = createApp({ fetch: slow, env: appEnv, log: quiet, background: (p) => jobs.push(p) });
  const open = () => app(delivery('pull_request', { action: 'opened', pull_request: { number: 5, head: { sha: 'head' }, base: { ref: 'base' } } }));
  assert.equal((await open()).status, 202);
  assert.equal(state.checks[0].status, 'in_progress');
  broken = true;
  release();
  await Promise.all(jobs);
  assert.equal(state.checks[0].status, 'completed');
  assert.equal(state.checks[0].conclusion, 'failure');
  assert.match(state.checks[0].output.title, /could not finish/);
  // A failure before the check exists is left to GitHub's delivery log.
  state.fail = { status: 500 };
  assert.equal((await open()).status, 500);
});

/** Stands in for Vercel's Runtime Cache, which stores JSON. */
function sharedStore() {
  const data = new Map();
  return { data, get: async (k) => data.has(k) ? JSON.parse(data.get(k)) : undefined, set: async (k, v, { ttl }) => { assert.equal(ttl, 86400); data.set(k, JSON.stringify(v)); } };
}
const audits = (state) => state.calls.filter((c) => c === '/repos/acme/notes').length;

test('servers share reports, and a push refreshes them all', async () => {
  let time = Date.parse('2026-12-10');
  const { fetch, state } = fakeGitHub({ commits: history(), installed: true });
  const sharedCache = sharedStore();
  const [a, b] = [0, 1].map(() => createApp({ fetch, env: appEnv, now: () => time, sharedCache }));
  const human = async (app) => (await (await get(app, '/api/audit/acme/notes')).json()).counts.human;
  assert.deepEqual([await human(a), await human(b)], [12, 12]);
  assert.equal(audits(state), 1);
  time += 1000;
  state.commits.unshift(commit());
  await a(delivery('push', { ref: 'refs/heads/feature' }));
  time += 1000;
  assert.deepEqual([await human(b), await human(a)], [13, 13]);
  assert.equal(audits(state), 2);
});

test('an audit overtaken by a push on another server is not cached', async () => {
  let time = Date.parse('2026-12-10');
  const gh = fakeGitHub({ commits: history(), installed: true });
  const sharedCache = sharedStore();
  let hold = null;
  const slow = async (url, init) => { const res = await gh.fetch(url, init); if (hold && url.includes('/commits?')) await hold; return res; };
  const a = createApp({ fetch: slow, env: appEnv, now: () => time, sharedCache });
  const b = createApp({ fetch: gh.fetch, env: appEnv, now: () => time, sharedCache });
  let release;
  hold = new Promise((resolve) => { release = resolve; });
  const old = get(a, '/api/audit/acme/notes');
  await new Promise((resolve) => { setTimeout(resolve, 20); });
  time += 1000;
  gh.state.commits = [commit(), ...gh.state.commits];
  await b(delivery('push', { ref: 'refs/heads/feature' }));
  release();
  await old;
  assert.equal((await (await get(a, '/api/audit/acme/notes')).json()).counts.human, 13);
});

test('a broken shared cache falls back to memory', async () => {
  const { fetch, state } = fakeGitHub({ commits: history() });
  const broken = async () => { throw new Error('down'); };
  const app = createApp({ fetch, log: quiet, sharedCache: { get: broken, set: broken } });
  assert.equal((await get(app, '/c/acme/notes')).status, 200);
  assert.equal((await get(app, '/c/acme/notes')).status, 200);
  assert.equal(audits(state), 1);
});

/** The review signal of a repository, as "approved/checked". */
async function approvals(github, env = { GITHUB_TOKEN: 't' }) {
  const report = await (await get(createApp({ fetch: fakeGitHub(github).fetch, env }), '/api/audit/acme/notes')).json();
  return report.signals.find((s) => s.id === 'review').detail.match(/^(\d+) of (\d+) commits checked$/).slice(1).join('/');
}

test('only an approval by another person who is involved counts', async () => {
  const c = commit({ message: 'Squashed (#4)', parents: [] });
  const with_ = (...list) => approvals({ commits: [c], closedPulls: [merged(4, c.sha, 'jane')], reviews: { 4: list } });
  assert.equal(await with_(review()), '1/1');
  assert.equal(await with_(review('sam', { author_association: 'CONTRIBUTOR' })), '1/1');
  assert.equal(await with_(review('sam', { state: 'CHANGES_REQUESTED' }), review(), review('sam', { state: 'COMMENTED' })), '1/1');
  for (const [why, ...list] of [
    ['none'], ['the author', review('jane')], ['a stranger', review('sam', { author_association: 'NONE' })],
    ['a bot', review('ci', { user: { login: 'ci[bot]', type: 'Bot' } })], ['an agent', review('Copilot')],
    ['taken back', review(), review('sam', { state: 'CHANGES_REQUESTED' })], ['dismissed', review('sam', { state: 'DISMISSED' })],
    ['after the merge', review('sam', { submitted_at: '2026-12-03T00:00:00Z' })], ['a deleted account', review('sam', { user: null })]
  ]) assert.equal(await with_(...list), '0/1', why);
  // The number in the message names a real, approved pull request, but this commit was not merged by it.
  assert.equal(await approvals({ commits: [c], closedPulls: [merged(4, 'e'.repeat(40))], reviews: { 4: [review()] } }), '0/1');
});

test('approval of a merge covers the commits it brought in, except the approver\'s own', async () => {
  const commits = [
    commit({ sha: 'm', message: 'Merge pull request #4 from x/y', parents: ['b', 'f2'] }),
    commit({ sha: 'f2', parents: ['f1'] }), commit({ sha: 'f1', login: 'sam', parents: ['a'] }),
    commit({ sha: 'b', parents: ['a'] }), commit({ sha: 'a', parents: [] })
  ];
  assert.equal(await approvals({ commits, closedPulls: [merged(4, 'm')], reviews: { 4: [review()] } }), '1/4');
  assert.equal(await approvals({ commits, closedPulls: [merged(4, 'm')], reviews: { 4: [review(), review('kim')] } }), '2/4');
});

test('approval of a rebase merge covers each of its commits', async () => {
  const at = (day) => `2026-12-0${day}T00:00:00Z`;
  const chain = (...messages) => messages.reduce((list, message, i) => [commit({ message, authored: at(i + 1), parents: [list[0]?.sha ?? 'root'] }), ...list], []);
  // Oldest to newest: a direct push, a three-commit rebase merge, and a squash merge with a custom title.
  const commits = chain('direct', 'one', 'two', 'three', 'direct again', 'custom title');
  const [squashed, , three, two, one] = commits;
  const original = (c) => commit({ message: c.commit.message, authored: c.commit.author.date });
  const github = {
    commits,
    closedPulls: [merged(8, squashed.sha), merged(7, three.sha), { ...merged(6, commits.at(-1).sha), merged_at: null }],
    pullsById: { 7: [one, two, three].map(original), 8: [commit({ message: 'a' }), commit({ message: 'b' })] },
    reviews: { 6: [review()], 7: [review()], 8: [review()] }
  };
  assert.equal(await approvals(github), '4/6');
  // Without a token Kobi does not read the commits of a pull request, so it credits only the one GitHub names.
  assert.equal(await approvals(github, {}), '2/6');
});

test('a named co-author has to be a real person', async () => {
  const accountable = async (by, commits = []) => {
    const users = { sam: { login: 'sam', id: 5, type: 'User' }, acme: { login: 'acme', id: 6, type: 'Organization' } };
    const github = fakeGitHub({ commits: [claude({ message: `x\n\nCo-authored-by: ${by}` }), ...commits], users });
    const report = await (await get(createApp({ fetch: github.fetch }), '/api/audit/acme/notes')).json();
    return report.signals.find((s) => s.id === 'accountability').value === 1;
  };
  assert.equal(await accountable('Sam <5+sam@users.noreply.github.com>'), true);
  assert.equal(await accountable('Sam <sam@users.noreply.github.com>'), true);
  assert.equal(await accountable('Jane <jane@example.com>', [commit()]), true);
  for (const by of ['Jane <jane@example.com>', 'Sam <9+sam@users.noreply.github.com>', 'Nobody <1+nobody@users.noreply.github.com>', 'Acme <6+acme@users.noreply.github.com>']) {
    assert.equal(await accountable(by), false, by);
  }
  assert.equal(await accountable('Jane <jane@example.com>', [commit({ login: null })]), false);
});

test('a push to a public repository links a signed certificate, when Kobi Core is set up', async () => {
  const env = { ...appEnv, KOBI_CORE_URL: 'https://core.test/', KOBI_API_KEY: 'key' };
  const run = async ({ isPrivate = false, answer = () => Response.json({ id: 'KOBI-2026-1231-0123456789AB' }, { status: 201 }), settings = env } = {}) => {
    const gh = fakeGitHub({ commits: history(), installed: true, isPrivate });
    const sent = [];
    const fetch = async (url, init) => {
      if (!String(url).startsWith('https://core.test')) return gh.fetch(url, init);
      sent.push({ url, auth: init.headers.authorization, body: JSON.parse(init.body) });
      return answer();
    };
    const repository = { full_name: 'acme/notes', default_branch: 'main', private: isPrivate };
    await hookApp({ fetch, env: settings, log: quiet })(delivery('push', { ref: 'refs/heads/main', after: gh.state.commits[0].sha, repository }));
    const [check] = gh.state.checks;
    assert.equal(check.status, 'completed');
    assert.match(check.output.title, /Human 92%/);
    return { sent, summary: check.output.summary };
  };

  const ok = await run();
  assert.deepEqual(ok.sent, [{ url: 'https://core.test/v1/certificates', auth: 'Bearer key', body: { repository: 'acme/notes' } }]);
  assert.ok(ok.summary.includes('[KOBI-2026-1231-0123456789AB](https://core.test/v1/certificates/KOBI-2026-1231-0123456789AB/report.html)'));

  assert.equal((await run({ isPrivate: true })).sent.length, 0);
  assert.equal((await run({ settings: appEnv })).sent.length, 0);
  for (const answer of [() => Response.json({}, { status: 503 }), () => Response.json({ id: 'x](https://evil.test)' }), () => { throw new Error('down'); }]) {
    assert.doesNotMatch((await run({ answer })).summary, /Signed certificate/);
  }
});

test('the privacy page mentions the registry only when certificates are signed', async () => {
  const page = async (env) => (await get(createApp({ env }), '/privacy')).text();
  assert.doesNotMatch(await page({}), /registry/);
  assert.match(await page({ KOBI_CORE_URL: 'https://core.test', KOBI_API_KEY: 'key' }), /registry/);
});
