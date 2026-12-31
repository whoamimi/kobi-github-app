import { readFile } from 'node:fs/promises';
import { auditRepo, NotFound } from './audit.js';
import { benchmarkBadge, messageBadge, reportBadge } from './badge.js';
import { GitHub } from './github.js';
import { certificatePage, landingPage, messagePage, privacyPage, supportPage } from './pages.js';
import { handleWebhook, validSignature } from './webhooks.js';

const FRESH = 10 * 60e3;
const STALE = 24 * 3600e3;
const MISSING = 60e3;
const MAX_CACHE = 1000;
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

export function createApp({ env = {}, fetch = globalThis.fetch, now = () => Date.now(), log = console } = {}) {
  const gh = new GitHub({
    appId: env.GITHUB_APP_ID,
    privateKey: env.GITHUB_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    token: env.GITHUB_TOKEN,
    fetch
  });
  const installUrl = env.GITHUB_APP_SLUG ? `https://github.com/apps/${env.GITHUB_APP_SLUG}/installations/new` : null;
  const cache = new Map();
  const inflight = new Map();

  async function lookup({ owner, repo }) {
    const key = `${owner}/${repo}`.toLowerCase();
    // The privacy policy promises reports are gone after a day. Entries are in age order.
    for (const [k, { at }] of cache) {
      if (now() - at < STALE) break;
      cache.delete(k);
    }
    const hit = cache.get(key);
    const age = hit ? now() - hit.at : Infinity;
    if (hit && age < (hit.report ? FRESH : MISSING)) {
      if (!hit.report) throw new NotFound();
      return hit.report;
    }
    if (inflight.has(key)) return inflight.get(key);
    const entry = { report: null, at: now() };
    const job = (async () => {
      try {
        const token = await gh.tokenFor(owner, repo);
        entry.report = await auditRepo(gh, { owner, repo, token, now: new Date(now()) });
      } catch (e) {
        if (!(e instanceof NotFound)) {
          // A GitHub outage or rate limit should not blank badges that worked an hour ago.
          if (hit?.report && age < STALE) return hit.report;
          throw e;
        }
      }
      // A webhook may have invalidated this key while the audit ran.
      if (inflight.get(key) === job) {
        cache.delete(key);
        cache.set(key, entry);
        if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
      }
      if (!entry.report) throw new NotFound();
      return entry.report;
    })();
    inflight.set(key, job);
    try { return await job; } finally { if (inflight.get(key) === job) inflight.delete(key); }
  }

  const reply = (body, type, status = 200, headers = {}) => new Response(body, {
    status, headers: { 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', ...headers }
  });
  const html = (body, status) => reply(body, 'text/html; charset=utf-8', status, { 'content-security-policy': CSP, 'cache-control': 'no-cache' });
  // GitHub's image proxy honours max-age, so this bounds how old a README badge can be.
  const svg = (body, seconds = 300) => reply(body, 'image/svg+xml; charset=utf-8', 200, {
    'cache-control': `public, max-age=${seconds}, s-maxage=${seconds}`, 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'"
  });
  const json = (body, status = 200) => reply(JSON.stringify(body), 'application/json', status, { 'cache-control': 'no-cache', 'access-control-allow-origin': '*' });

  function explain(e) {
    if (e instanceof NotFound) return { status: 404, title: 'Repository not found', body: 'It may be private, renamed or misspelt. Private repositories need the GitHub App and an opt-in.' };
    if (e.rateLimited) return { status: 503, title: 'GitHub rate limit reached', body: 'Kobi has used its GitHub allowance for now. Please try again later.' };
    log.error(e);
    return { status: 502, title: 'Audit unavailable', body: 'GitHub did not return a usable answer. Please try again shortly.' };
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
    const name = payload.repository?.full_name?.toLowerCase();
    if (name) { cache.delete(name); inflight.delete(name); }
    // Finish before replying: serverless hosts stop work once the response is sent,
    // and a failure then shows in GitHub's delivery log, where it can be redelivered.
    try {
      return json({ result: await handleWebhook(req.headers.get('x-github-event'), payload, { gh, publicUrl: origin(req), log }) });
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
    if (path === '/support') return html(supportPage({ installUrl, email: env.SUPPORT_EMAIL }));
    if (path === '/privacy') return html(privacyPage({ installUrl, email: env.SUPPORT_EMAIL }));
    if (path === '/healthz') return reply('ok', 'text/plain');
    if (assets[path]) return assets[path]();
    if (path === '/audit') {
      const input = url.searchParams.get('repo') ?? '';
      const r = parseRepo(input);
      if (!r) return html(landingPage({ installUrl, input, error: 'Enter a GitHub repository, such as github.com/owner/repo.' }), 400);
      return new Response(null, { status: 303, headers: { location: `/c/${r.owner}/${r.repo}` } });
    }

    const [, kind, ...rest] = path.split('/');
    const query = { theme: url.searchParams.get('theme') ?? undefined, show: url.searchParams.get('show') ?? undefined };

    if (kind === 'badge' && (rest.length === 2 || rest.length === 3) && path.endsWith('.svg')) {
      rest[rest.length - 1] = rest.at(-1).slice(0, -4);
      const target = parseRepo(rest.slice(0, 2).join('/'));
      try {
        if (!target) throw new NotFound();
        const report = await lookup(target);
        if (rest.length === 2) return svg(reportBadge(report, query));
        const bench = report.benchmarks.find((b) => b.id === rest[2]);
        return svg(bench ? benchmarkBadge(bench, query) : messageBadge('Unknown benchmark', 'Check the badge address'));
      } catch (e) {
        // Always 200: image proxies replace error responses with a broken-image icon.
        const { title } = explain(e);
        return svg(messageBadge(title, 'No certificate issued'), 60);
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
    return html(messagePage({ title: 'Page not found', body: 'There is nothing at this address.', installUrl }), 404);
  };
}
