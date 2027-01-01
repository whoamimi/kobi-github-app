import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { badgeMarkdown, insertBadges } from '../action/readme.js';
import { createApp } from '../src/app.js';
import { fileBadge, MAX_WIDTH, messageBadge, reportBadge } from '../src/badge.js';
import { BENCHMARKS } from '../src/benchmarks.js';
import { CATALOGUE } from '../src/catalogue.js';
import { appEnv, claude, commit, delivery, fakeGitHub } from './helpers.js';

const quiet = { error() {} };
const get = (app, path) => app(new Request(`https://kobi.test${path}`));
const text = async (app, path) => (await get(app, path)).text();
const PAGES = ['/', '/badges', '/guides', '/guides/github', '/guides/wordpress', '/services', '/support', '/privacy'];

test('every page is served, and its links and images lead somewhere', async () => {
  const app = createApp({ env: { PUBLIC_URL: 'https://kobi.test' } });
  const seen = new Set();
  for (const page of PAGES) {
    const res = await get(app, page);
    assert.equal(res.status, 200, page);
    const body = await res.text();
    assert.match(body, /<nav class="tabs"/, page);
    const ids = new Set([...body.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
    for (const [, link] of body.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (link.startsWith('#')) assert.ok(ids.has(link.slice(1)), `${page} ${link}`);
      if (link.startsWith('/')) seen.add(link);
    }
  }
  for (const link of seen) assert.equal((await get(app, link)).status, 200, link);
  assert.equal((await get(app, '/badges/nope.svg')).status, 404);
});

test('sections and tables are numbered in order', async () => {
  const body = await text(createApp(), '/services');
  const heads = [...body.matchAll(/<h([23])[^>]*>([\d.]+)\. /g)].map((m) => m[2]);
  assert.deepEqual(heads.slice(0, 4), ['1', '1.1', '1.2', '2']);
  assert.equal(heads.length, body.match(/<h[23]/g).length);
  assert.deepEqual([...body.matchAll(/<caption>Table (\d+)\./g)].map((m) => m[1]), ['1', '2', '3']);
});

test('the badge lookup covers every badge', () => {
  const badges = CATALOGUE.flatMap((g) => g.badges);
  assert.equal(new Set(badges.map((b) => b.code)).size, badges.length);
  for (const { id } of BENCHMARKS) assert.ok(badges.some((b) => b.path === `/${id}.svg`), id);
  for (const b of badges) assert.match(b.svg(), /^<svg [^]*<\/svg>$/);
});

test('badges are 20px high, within the maximum width, and centre the mascot on the round end', () => {
  const report = { score: 8.7, status: 'Certified', humanShare: 0.86, humanShareRange: { low: 0.1, high: 1 }, issuedAt: '2026-12-31T10:00:00Z', files: [{ path: `${'W'.repeat(99)}😀.md`, commits: 1, humanShare: null }] };
  const svgs = [
    ...CATALOGUE.flatMap((g) => g.badges.map((b) => b.svg())), messageBadge('W'.repeat(99), 'W'.repeat(99)), fileBadge(report, report.files[0].path),
    reportBadge({ ...report, score: null, humanShare: null, status: 'Not enough evidence' }), reportBadge({ ...report, status: 'Needs review' })
  ];
  for (const svg of svgs) {
    const [, width, height, box] = svg.match(/^<svg [^>]*? width="(\d+)" height="(\d+)" viewBox="0 0 (\d+) 200"/);
    assert.equal(height, '20');
    assert.ok(width <= MAX_WIDTH, svg);
    assert.equal(Number(box), width * 10);
    const end = [...svg.matchAll(/<text x="(\d+)" y="138" textLength="(\d+)"/g)].map(([, x, w]) => Number(x) + Number(w));
    assert.ok(end[1] <= box - 80, svg);
    // The round end has a radius of 100, so its middle is at 100, 100.
    const [, x, y, w, h, frame] = svg.match(/<svg x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" overflow="visible" viewBox="([^"]+)"/).map((v, i) => (i > 0 && i < 5 ? Number(v) : v));
    assert.deepEqual([x + w / 2, y + h / 2], [100, 100]);
    // The mascot's body is 18 down and 2 across. Its lobes reach from 4 to 96 and 5 to 94; with the cap and outline, from 10 to 116.
    const [left, top, side] = frame.split(' ').map(Number);
    const middle = svg.includes('class="cap"') ? 63 : 67.5;
    assert.ok(Math.abs(left + side / 2 - 52) < 0.5 && Math.abs(top + side / 2 - middle) < 0.5, frame);
  }
});

test('the scale of a badge can be set, within limits', async () => {
  const size = async (query) => (await text(createApp(), `/badges/KR-TS.svg${query}`)).match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number);
  const [width] = await size('');
  assert.deepEqual(await size('?scale=2'), [width * 2, 40]);
  assert.deepEqual(await size('?scale=999'), [width * 3, 60]);
  for (const bad of ['', 'x', '0', 'NaN']) assert.deepEqual(await size(`?scale=${bad}`), [width, 20]);
  assert.equal((await size('?scale=-4'))[1], 10);
});

test('pages say whether certificates are signed', async () => {
  const on = createApp({ env: { KOBI_CORE_URL: 'https://core.test/', KOBI_API_KEY: 'key' } });
  for (const page of ['/badges', '/guides/github', '/services']) {
    assert.match(await text(createApp(), page), /not connected to a Kobi Core server/);
    const body = await text(on, page);
    assert.match(body, /https:\/\/core\.test/);
    assert.doesNotMatch(body, /not connected|YOUR-KOBI-CORE/);
  }
});

test('a badge can describe one file', async () => {
  const commits = [claude({ files: [{ filename: 'posts/a b.md', changes: 1 }] }), commit({ files: [{ filename: 'posts/a b.md', changes: 1 }] })];
  const app = createApp({ fetch: fakeGitHub({ commits }).fetch });
  const badge = await text(app, '/badge/acme/notes.svg?file=posts%2Fa+b.md');
  assert.match(badge, /a b\.md/);
  assert.match(badge, /50% human/);
  const missing = await text(app, '/badge/acme/notes.svg?file=%3Cscript%3E');
  assert.match(missing, />File not listed</);
  assert.ok(!missing.includes('<script>'));
});

test('exports the history as PROV', async () => {
  const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((x) => x.repeat(40));
  const commits = [
    claude({ sha: d, parents: [c] }),
    commit({ sha: c, parents: [b], login: null }),
    commit({ sha: b, parents: [a], message: "x\n\nAssisted-by: Some Tool (v'1)" }),
    commit({ sha: a, parents: ['e'.repeat(40)] })
  ];
  const doc = await (await get(createApp({ fetch: fakeGitHub({ commits }).fetch, env: { PUBLIC_URL: 'https://kobi.test' } }), '/api/prov/acme/notes')).json();
  const [[id, history]] = Object.entries(doc.bundle);
  assert.deepEqual(doc.entity[id]['prov:type'], { $: 'prov:Bundle', type: 'xsd:QName' });
  assert.equal(Object.values(doc.wasGeneratedBy)[0]['prov:entity'], id);
  assert.deepEqual(Object.keys(history.entity), [d, c, b, a].map((s) => `commit:${s}`));
  const tool = 'tool:Some%20Tool%20%28v%271%29';
  assert.deepEqual(Object.keys(history.agent), ['tool:Claude', 'account:jane', tool]);
  const maker = (sha) => Object.values(history.wasAssociatedWith).filter((r) => r['prov:activity'] === `change:${sha}`).map((r) => r['prov:agent']);
  assert.deepEqual([a, b, c, d].map(maker), [['account:jane'], ['account:jane', tool], [], ['tool:Claude']]);
  assert.deepEqual(Object.values(history.actedOnBehalfOf), [{ 'prov:delegate': tool, 'prov:responsible': 'account:jane', 'prov:activity': `change:${b}` }]);
  // Every reference is described in the same place, and no commit outside the window is mentioned.
  for (const scope of [doc, history]) {
    const known = new Set(['entity', 'activity', 'agent'].flatMap((k) => Object.keys(scope[k] ?? {})));
    for (const [kind, records] of Object.entries(scope)) {
      if (['prefix', 'bundle', 'entity', 'activity', 'agent'].includes(kind)) continue;
      for (const r of Object.values(records)) for (const [k, v] of Object.entries(r)) if (!['prov:time', 'prov:type'].includes(k)) assert.ok(known.has(v), `${kind} ${v}`);
    }
  }
  assert.ok(!JSON.stringify(doc).includes('jane@example.com'));
});

test('the PROV export hides private and missing repositories, and handles empty ones', async () => {
  assert.equal((await get(createApp({ fetch: fakeGitHub({ commits: [commit()], isPrivate: true, installed: true }).fetch, env: appEnv }), '/api/prov/acme/notes')).status, 404);
  const shared = createApp({ fetch: fakeGitHub({ commits: [commit()], isPrivate: true, installed: true, files: { '.kobi/config.json': '{"publicBadge":true}' } }).fetch, env: appEnv });
  assert.equal((await get(shared, '/c/acme/notes')).status, 200);
  assert.equal((await get(shared, '/api/prov/acme/notes')).status, 404);
  assert.equal((await get(createApp({ fetch: fakeGitHub().fetch }), '/api/prov/acme/other')).status, 404);
  assert.equal((await get(createApp({ fetch: fakeGitHub().fetch }), '/api/prov/acme/notes')).status, 200);
});

const install = (event, payload) => delivery(event, { repository: undefined, ...payload });
function installed(options) {
  const gh = fakeGitHub({ installed: true, ...options });
  const jobs = [];
  const app = createApp({ fetch: gh.fetch, env: appEnv, log: quiet, background: (p) => jobs.push(p) });
  return { ...gh, app, send: async (req) => { const res = await app(req); await Promise.all(jobs); return res; } };
}

test('installing the app checks the latest commit of each repository', async () => {
  const repos = [{ full_name: 'acme/notes', private: false }, { full_name: 'acme/gone', private: false }];
  for (const [event, payload] of [
    ['installation', { action: 'created', repositories: repos }],
    ['installation', { action: 'unsuspend', repositories: repos }],
    ['installation_repositories', { action: 'added', repositories_added: repos, repositories_removed: [] }]
  ]) {
    const { state, send } = installed({ commits: [commit(), commit()] });
    assert.equal((await send(install(event, payload))).status, 202);
    assert.equal(state.checks.length, 1);
    assert.equal(state.checks[0].name, 'Kobi / provenance');
    assert.equal(state.checks[0].head_sha, state.commits[0].sha);
    assert.equal(state.checks[0].status, 'completed');
  }
  const empty = installed();
  assert.equal((await empty.send(install('installation', { action: 'created', repositories: repos }))).status, 202);
  assert.equal(empty.state.checks.length, 0);
});

test('removing a repository stops serving its report', async () => {
  const { app, state, send } = installed({ commits: [commit()], isPrivate: true, files: { '.kobi/config.json': '{"publicBadge":true}' } });
  assert.equal((await get(app, '/c/acme/notes')).status, 200);
  state.fail = { status: 404 };
  assert.equal((await get(app, '/c/acme/notes')).status, 200); // from the cache
  assert.equal((await send(install('installation_repositories', { action: 'removed', repositories_added: [], repositories_removed: [{ full_name: 'Acme/Notes' }] }))).status, 200);
  assert.equal((await get(app, '/c/acme/notes')).status, 404);
  assert.equal(state.checks.length, 0);
});

test('the Action writes badges between its markers and changes nothing else', () => {
  const options = { badges: 'full, citations score', theme: 'dark', repository: 'acme/notes', serviceUrl: 'https://kobi.test' };
  const badges = badgeMarkdown(options);
  assert.equal(badges, [
    '[![Kobi certificate](https://kobi.test/badge/acme/notes.svg?theme=dark)](https://kobi.test/c/acme/notes)',
    '[![Kobi citations](https://kobi.test/badge/acme/notes/citations.svg?theme=dark)](https://kobi.test/c/acme/notes)',
    '[![Kobi certificate](https://kobi.test/badge/acme/notes.svg?show=score&theme=dark)](https://kobi.test/c/acme/notes)'
  ].join('\n'));
  assert.throws(() => badgeMarkdown({ ...options, badges: 'constructor' }), /no badge called/);

  const once = insertBadges('```sh\n# comment\n```\n# Title\n\n\nText\n', 'B');
  assert.equal(once, '```sh\n# comment\n```\n# Title\n\n<!-- kobi:start -->\nB\n<!-- kobi:end -->\n\nText\n');
  assert.equal(insertBadges(once, 'B'), once);
  assert.equal(insertBadges(once, 'C'), once.replace('\nB\n', '\nC\n'));
  assert.equal(insertBadges('Text', 'B'), '<!-- kobi:start -->\nB\n<!-- kobi:end -->\n\nText');
  assert.equal(insertBadges('# T\r\nText\r\n', 'B'), '# T\r\n\r\n<!-- kobi:start -->\r\nB\r\n<!-- kobi:end -->\r\n\r\nText\r\n');
  assert.throws(() => insertBadges('<!-- kobi:start -->', 'B'), /needs both/);
});

test('the guide, the Action and its description agree', async () => {
  const action = readFileSync(new URL('../action.yml', import.meta.url), 'utf8');
  const guide = await text(createApp(), '/guides/github');
  const names = (section) => [...action.split(`\n${section}:\n`)[1].split(/\n\S/)[0].matchAll(/^ {2}([\w-]+):/gm)].map((m) => m[1]);
  for (const name of [...names('inputs'), ...names('outputs')]) assert.ok(guide.includes(`<code>${name}</code>`), name);
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(guide.includes(`whoamimi/kobi-github-app@v${version.split('.')[0]}`));
  for (const { id } of BENCHMARKS) assert.doesNotThrow(() => badgeMarkdown({ badges: id, theme: 'light', repository: 'a/b', serviceUrl: 'https://kobi.test' }));
});
