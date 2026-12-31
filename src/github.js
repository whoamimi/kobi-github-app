import { createSign } from 'node:crypto';

const API = 'https://api.github.com';
const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');

export class GitHubError extends Error {
  constructor(status, message, rateLimited = false) {
    super(message);
    this.status = status;
    this.rateLimited = rateLimited;
  }
}

export class GitHub {
  #tokens = new Map();

  constructor({ appId, privateKey, token, fetch = globalThis.fetch }) {
    this.appId = appId;
    this.privateKey = privateKey;
    this.token = token;
    this.fetch = fetch;
  }

  async request(path, { token, method = 'GET', body, raw = false } = {}) {
    const res = await this.fetch(API + path, {
      method,
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
      headers: {
        accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'user-agent': 'kobi-github-app',
        'x-github-api-version': '2022-11-28',
        ...(body && { 'content-type': 'application/json' }),
        ...(token && { authorization: `Bearer ${token}` })
      }
    });
    if (!res.ok) {
      const limited = res.status === 429 || (res.status === 403 &&
        (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after')));
      const detail = await res.text().catch(() => '');
      throw new GitHubError(res.status, `GitHub ${res.status} on ${method} ${path}: ${detail.slice(0, 200)}`, limited);
    }
    return raw ? res.text() : res.json();
  }

  appJwt(now = Math.floor(Date.now() / 1000)) {
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iat: now - 60, exp: now + 540, iss: this.appId })}`;
    return `${unsigned}.${createSign('RSA-SHA256').update(unsigned).sign(this.privateKey, 'base64url')}`;
  }

  async installationToken(id) {
    const cached = this.#tokens.get(id);
    if (cached && cached.expires > Date.now() + 5 * 60e3) return cached.token;
    const { token, expires_at } = await this.request(`/app/installations/${id}/access_tokens`, { method: 'POST', token: this.appJwt() });
    this.#tokens.set(id, { token, expires: Date.parse(expires_at) });
    return token;
  }

  /** Drops a token that may not match what the installation can now reach. */
  forgetToken(id) {
    this.#tokens.delete(id);
  }

  /** Installation token when the app is installed, else the shared token, else anonymous. */
  async tokenFor(owner, repo) {
    if (this.appId && this.privateKey) {
      try {
        const { id } = await this.request(`/repos/${owner}/${repo}/installation`, { token: this.appJwt() });
        return await this.installationToken(id);
      } catch (e) {
        // 404: not installed. 403: the installation is suspended, so treat it as not installed.
        if (e.rateLimited || (e.status !== 404 && e.status !== 403)) throw e;
      }
    }
    return this.token || undefined;
  }
}
