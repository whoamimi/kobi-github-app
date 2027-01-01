import { createHmac, generateKeyPairSync } from 'node:crypto';

export const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs1', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
export const SECRET = 'hook-secret';
export const appEnv = { GITHUB_APP_ID: '1', GITHUB_PRIVATE_KEY: privateKey, GITHUB_WEBHOOK_SECRET: SECRET, PUBLIC_URL: 'https://kobi.test' };

let n = 0;
export function commit({ sha = (++n).toString(16).padStart(40, '0'), message = 'Edit', login = 'jane', type = 'User', name = 'Jane', email = 'jane@example.com', parents = ['f'.repeat(40)], verified = true, reason = 'valid', date = '2026-12-01T00:00:00Z', authored = date, files = [{ filename: 'docs/a.md', changes: 10, status: 'modified' }] } = {}) {
  return {
    sha, files, parents: parents.map((p) => ({ sha: p })), author: login && { login, type },
    commit: { message, author: { name, email, date: authored }, committer: { date }, verification: { verified, reason } }
  };
}
export const claude = (o) => commit({ login: 'claude', name: 'Claude', email: 'noreply@anthropic.com', ...o });

/** A merged pull request, and a review of it, as GitHub lists them. */
export const merged = (number, sha, login = 'claude') => ({ number, user: { login }, merged_at: '2026-12-02T00:00:00Z', updated_at: '2026-12-02T00:00:00Z', merge_commit_sha: sha });
export const review = (login = 'sam', o = {}) => ({ user: { login, type: 'User' }, state: 'APPROVED', author_association: 'MEMBER', submitted_at: '2026-12-01T12:00:00Z', ...o });

/** A stand-in for api.github.com serving one repository, acme/notes. */
export function fakeGitHub({ commits = [], files = {}, isPrivate = false, installed = false, pull = [], openPulls = [], closedPulls = [], pullsById = {}, reviews = {}, users = {}, fail = null, suspended = false } = {}) {
  const state = { calls: [], checks: [], commits, files, isPrivate, fail };
  const fetch = async (url, init) => {
    const { pathname, searchParams: q } = new URL(url);
    state.calls.push(pathname);
    const json = (body, status = 200, headers) => new Response(JSON.stringify(body), { status, headers });
    if (state.fail) return json({}, state.fail.status, state.fail.headers);
    if (pathname === '/app/installations/7/access_tokens') return suspended ? json({}, 403) : json({ token: 't', expires_at: '2999-01-01T00:00:00Z' });
    const base = '/repos/acme/notes';
    if (pathname === `${base}/installation`) return installed ? json({ id: 7 }) : json({}, 404);
    if (pathname === base) return json({ full_name: 'acme/notes', html_url: 'https://github.com/acme/notes', default_branch: 'main', private: state.isPrivate });
    if (pathname === `${base}/commits`) {
      if (!state.commits.length) return json({}, 409);
      const at = (Number(q.get('page') ?? 1) - 1) * 100;
      return json(state.commits.slice(at, at + Number(q.get('per_page') ?? 100)));
    }
    if (pathname === `${base}/pulls`) return json((q.get('state') === 'closed' ? closedPulls : openPulls).slice((Number(q.get('page')) - 1) * 100, Number(q.get('page')) * 100));
    const reviewed = pathname.match(/^\/repos\/acme\/notes\/pulls\/(\d+)\/reviews$/)?.[1];
    if (reviewed) return json(reviews[reviewed] ?? []);
    if (pathname.startsWith('/users/')) { const user = users[pathname.slice(7)]; return user ? json(user) : json({}, 404); }
    const listed = pathname.match(/^\/repos\/acme\/notes\/pulls\/(\d+)\/commits$/)?.[1];
    if (listed) return json(q.get('page') === '1' ? pullsById[listed] ?? pull : []);
    if (pathname.startsWith(`${base}/commits/`)) return json([...state.commits, ...pull].find((c) => c.sha === pathname.split('/').at(-1)));
    if (pathname.startsWith(`${base}/contents/`)) {
      const key = `${pathname.slice(base.length + 10)}@${q.get('ref')}`;
      const body = state.files[key] ?? state.files[key.split('@')[0]];
      return body === undefined ? json({}, 404) : new Response(body);
    }
    if (pathname === `${base}/check-runs`) { state.checks.push(JSON.parse(init.body)); return json({ id: state.checks.length }, 201); }
    if (pathname.startsWith(`${base}/check-runs/`)) { Object.assign(state.checks[pathname.split('/').at(-1) - 1], JSON.parse(init.body)); return json({}); }
    return json({}, 404);
  };
  return { fetch, state };
}

export function delivery(event, payload, secret = SECRET) {
  const body = JSON.stringify({ installation: { id: 7 }, repository: { full_name: 'acme/notes', default_branch: 'main' }, ...payload });
  return new Request('https://kobi.test/webhooks/github', {
    method: 'POST', body, headers: { 'x-github-event': event, 'x-hub-signature-256': `sha256=${createHmac('sha256', secret).update(body).digest('hex')}` }
  });
}
