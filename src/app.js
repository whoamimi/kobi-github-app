import { readFile } from 'node:fs/promises';
import { auditRepo, listCommits, NotFound } from './audit.js';
import { benchmarkBadge, fileBadge, messageBadge, reportBadge, scaled } from './badge.js';
import { createCache } from './cache.js';
import { sampleBadge } from './catalogue.js';
import { createCertifier } from './core.js';
import { GitHub } from './github.js';
import { badgesPage, githubGuide, guidesPage, servicesPage, wordpressGuide } from './guides.js';
import { certificatePage, landingPage, messagePage, privacyPage, supportPage } from './pages.js';
import { findPeople } from './people.js';
import { provenance } from './prov.js';
import { affectedRepos, handleWebhook, validSignature } from './webhooks.js';

const FRESH = 10 * 60e3;
const MISSING = 60e3;
const MAX_BODY = 25 * 1024 * 1024; // GitHub's own webhook limit

const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

/** Accepts owner/repo, any github.com URL, or an SSH remote. Returns null when it is none of these. */
export function parseRepo(input) {
  const path = String(input ?? '').trim()
    .replace(/^git@github\.com:/i, '')
    .replace(/^(?:https?:\/\/|ssh:\/\/git@)?(?:www\.)?github\.com\//i, '');
  const [owner, name = ''] = path.split(/[/?#]/);
  const repo = name.replace(/\.git$/i, '');
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(owner) || !/^[\w.-]{1,100}$/.test(repo) || /^\.+$/.test(repo)) return null;
  return { owner, repo };
}

/**
 * @param sharedCache a cache seen by every server, when there can be more than one. See cache.js
 * @param background  keeps the server running until a promise settles, where the host would otherwise stop it
 */
export function createApp({ env = {}, fetch = globalThis.fetch, now = () => Date.now(), log = console, sharedCache, background = () => {} } = {}) {
  const gh = new GitHub({
    appId: env.GITHUB_APP_ID,
    privateKey: env.GITHUB_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    token: env.GITHUB_TOKEN,
    fetch
  });
  const installUrl = env.GITHUB_APP_SLUG ? `https://github.com/apps/${env.GITHUB_APP_SLUG}/installations/new` : null;
  const certify = createCertifier({ url: env.KOBI_CORE_URL, apiKey: env.KOBI_API_KEY, fetch, log });
  const coreUrl = certify ? env.KOBI_CORE_URL.replace(/\/+$/, '') : null;
  const cache = createCache({ shared: sharedCache, now, log });
  const inflight = new Map();

  async function lookup({ owner, repo }) {
    const key = `${owner}/${repo}`.toLowerCase();
    if (inflight.has(key)) return inflight.get(key);
    const job = refresh(key, owner, repo);
    inflight.set(key, job);
    try { return await job; } finally { if (inflight.get(key) === job) inflight.delete(key); }
  }

  async function refresh(key, owner, repo) {
    const hit = await cache.get(key);
    if (hit && !hit.stale && now() - hit.at < (hit.report ? FRESH : MISSING)) {
      if (!hit.report) throw new NotFound();
      return hit.report;
    }
    const entry = { report: null, at: now() };
    try {
      const token = await gh.tokenFor(owner, repo);
      entry.report = await auditRepo(gh, { owner, repo, token, now: new Date(now()) });
    } catch (e) {
      if (!(e instanceof NotFound)) {
        // A GitHub outage or rate limit should not blank badges that worked an hour ago.
        if (hit?.report) return hit.report;
        throw e;
      }
    }
    // A push may have arrived, here or on another server, while the audit ran.
    const current = await cache.get(key);
    if (!(current?.at > entry.at)) await cache.set(key, entry);
    if (!entry.report) throw new NotFound();
    return entry.report;
  }

  /** Marks a report as out of date for every server, instead of deleting it, so that audits already running see it. */
  function invalidate(key) {
    inflight.delete(key);
    return cache.set(key, { report: null, at: now(), stale: true });
  }

  const reply = (body, type, status = 200, headers = {}) => new Response(body, {
    status, headers: { 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', ...headers }
  });
  const html = (body, status) => reply(body, 'text/html; charset=utf-8', status, { 'content-security-policy': CSP, 'cache-control': 'no-cache' });
  // GitHub's image proxy honours max-age, so this bounds how old a README badge can be.
  const svg = (body, seconds = 300) => reply(body, 'image/svg+xml; charset=utf-8', 200, {
    'cache-control': `public, max-age=${seconds}, s-maxage=${seconds}`, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'access-control-allow-origin': '*'
  });
  const json = (body, status = 200) => reply(JSON.stringify(body), 'application/json', status, { 'cache-control': 'no-cache', 'access-control-allow-origin': '*' });

  function explain(e) {
    if (e instanceof NotFound) return { status: 404, title: 'Repository not found', body: 'The repository may be private, renamed or misspelt. A private repository requires the GitHub App and an explicit opt-in.' };
    if (e.rateLimited) return { status: 503, title: 'GitHub rate limit reached', body: 'Kobi has reached the request limit set by GitHub. The request may be repeated later.' };
    log.error(e);
    return { status: 502, title: 'Audit unavailable', body: 'GitHub did not return a valid response. The request may be repeated shortly.' };
  }

  async function webhook(req) {
    if (!env.GITHUB_WEBHOOK_SECRET || !gh.appId || !gh.privateKey) return json({ error: 'GitHub App is not configured' }, 503);
    const chunks = [];
    let size = 0;
    for await (const chunk of req.body ?? []) {
      size += chunk.length;
      if (size > MAX_BODY) return json({ error: 'payload too large' }, 413);
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    if (!validSignature(env.GITHUB_WEBHOOK_SECRET, body, req.headers.get('x-hub-signature-256'))) return json({ error: 'invalid signature' }, 401);
    let payload;
    try { payload = JSON.parse(body); } catch { return json({ error: 'expected a JSON payload' }, 400); }
    await Promise.all(affectedRepos(payload).map((name) => invalidate(name.toLowerCase())));
    // GitHub waits 10 seconds for a reply. Opening the check comes first, so a failure to do that still shows in
    // GitHub's delivery log, where it can be redelivered. The audit follows, and reports its own failure on the check.
    try {
      const { result, finish } = await handleWebhook(req.headers.get('x-github-event'), payload, { gh, publicUrl: origin(req), log, certify });
      if (finish) background(finish());
      return json({ result }, finish ? 202 : 200);
    } catch (e) {
      log.error(e);
      return json({ error: 'processing failed' }, 500);
    }
  }

  const origin = (req) => (env.PUBLIC_URL || new URL(req.url).origin).replace(/\/+$/, '');

  const asset = (file, type) => async () =>
    reply(await readFile(new URL(`../public/${file}`, import.meta.url)), type, 200, { 'cache-control': 'public, max-age=300' });
  const assets = {
    '/style.css': asset('style.css', 'text/css; charset=utf-8'),
    '/app.js': asset('app.js', 'text/javascript; charset=utf-8'),
    '/favicon.svg': asset('favicon.svg', 'image/svg+xml')
  };

  return async function handle(req) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (path === '/webhooks/github') return req.method === 'POST' ? webhook(req) : json({ error: 'use POST' }, 405);
    if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'method not allowed' }, 405);

    if (path === '/') return html(landingPage({ installUrl }));
    if (path === '/badges') return html(badgesPage({ installUrl, publicUrl: origin(req), coreUrl }));
    if (path === '/guides') return html(guidesPage({ installUrl }));
    if (path === '/guides/wordpress') return html(wordpressGuide({ installUrl, publicUrl: origin(req) }));
    if (path === '/guides/github') return html(githubGuide({ installUrl, publicUrl: origin(req), coreUrl }));
    if (path === '/services') return html(servicesPage({ installUrl, publicUrl: origin(req), coreUrl }));
    if (path === '/support') return html(supportPage({ installUrl, email: env.SUPPORT_EMAIL }));
    if (path === '/privacy') return html(privacyPage({ installUrl, email: env.SUPPORT_EMAIL, signs: Boolean(certify) }));
    if (path === '/healthz') return reply('ok', 'text/plain');
    if (assets[path]) return assets[path]();
    if (path === '/audit') {
      const input = url.searchParams.get('repo') ?? '';
      const r = parseRepo(input);
      if (!r) return html(landingPage({ installUrl, input, error: 'Enter the address of a GitHub repository, for example github.com/owner/repo.' }), 400);
      return new Response(null, { status: 303, headers: { location: `/c/${r.owner}/${r.repo}` } });
    }

    const [, kind, ...rest] = path.split('/');
    const draw = (body, seconds) => svg(scaled(body, url.searchParams.get('scale')), seconds);
    const query = { theme: url.searchParams.get('theme') ?? undefined, show: url.searchParams.get('show') ?? undefined };

    if (kind === 'badges' && rest.length === 1 && path.endsWith('.svg')) {
      const sample = sampleBadge(rest[0].slice(0, -4));
      if (sample) return draw(sample, 3600);
    }

    if (kind === 'badge' && (rest.length === 2 || rest.length === 3) && path.endsWith('.svg')) {
      rest[rest.length - 1] = rest.at(-1).slice(0, -4);
      const target = parseRepo(rest.slice(0, 2).join('/'));
      try {
        if (!target) throw new NotFound();
        const report = await lookup(target);
        if (rest.length === 2) return draw(url.searchParams.has('file') ? fileBadge(report, url.searchParams.get('file'), query) : reportBadge(report, query));
        const bench = report.benchmarks.find((b) => b.id === rest[2]);
        return draw(bench ? benchmarkBadge(bench, query) : messageBadge('Unknown benchmark', 'Check the badge address', query));
      } catch (e) {
        // Always 200: image proxies replace error responses with a broken-image icon.
        const { title } = explain(e);
        return draw(messageBadge(title, 'No certificate issued', query), 60);
      }
    }
    if ((kind === 'c' && rest.length === 2) || (kind === 'api' && rest[0] === 'audit' && rest.length === 3)) {
      const target = parseRepo(rest.slice(-2).join('/'));
      try {
        if (!target) throw new NotFound();
        const report = await lookup(target);
        return kind === 'c' ? html(certificatePage(report, { publicUrl: origin(req), installUrl })) : json(report);
      } catch (e) {
        const { status, title, body } = explain(e);
        return kind === 'c' ? html(messagePage({ title, body, installUrl }), status) : json({ error: title }, status);
      }
    }
    if (kind === 'api' && rest[0] === 'prov' && rest.length === 3) {
      const target = parseRepo(rest.slice(1).join('/'));
      try {
        if (!target) throw new NotFound();
        const report = await lookup(target);
        const [owner, repo] = report.repo.fullName.split('/');
        const base = `/repos/${report.repo.fullName}`;
        const token = await gh.tokenFor(owner, repo);
        // The export names accounts. A private repository that shares its certificate has not agreed to that.
        if ((await gh.request(base, { token })).private) throw new NotFound();
        // Read again, up to the same commit, because reports are cached without account names.
        const { commits } = report.repo.head ? await listCommits(gh, base, report.repo.head, token) : { commits: [] };
        return json(provenance(report, commits, await findPeople(gh, commits, token), origin(req)));
      } catch (e) {
        const { status, title } = explain(e);
        return json({ error: title }, status);
      }
    }
    return html(messagePage({ title: 'Page not found', body: 'No page exists at this address.', installUrl }), 404);
  };
}
