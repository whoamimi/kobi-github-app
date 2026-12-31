// Registers the GitHub App through GitHub's manifest flow and saves its credentials to .env.
//   npm run register -- https://kobi.your-domain.com [organisation]
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const [publicUrl, org] = process.argv.slice(2);
if (!publicUrl || !/^https:\/\//.test(publicUrl)) {
  console.error('Usage: npm run register -- https://your-deployment.example [organisation]');
  process.exit(1);
}
const root = publicUrl.replace(/\/+$/, '');
const PORT = 3456;
const state = randomBytes(16).toString('hex');
const manifest = {
  name: 'Kobi',
  url: root,
  description: 'Evaluates and certifies the human and AI contribution history of a repository.',
  hook_attributes: { url: `${root}/webhooks/github` },
  redirect_url: `http://localhost:${PORT}/callback`,
  public: true,
  default_permissions: { metadata: 'read', contents: 'read', pull_requests: 'read', checks: 'write' },
  default_events: ['push', 'pull_request', 'repository', 'check_run']
};
const action = `https://github.com/${org ? `organizations/${encodeURIComponent(org)}/` : ''}settings/apps/new?state=${state}`;
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function save(values) {
  let env = existsSync('.env') ? readFileSync('.env', 'utf8') : readFileSync('.env.example', 'utf8');
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}="${String(value).replace(/\r?\n/g, '\\n')}"`;
    const pattern = new RegExp(`^${key}=.*$`, 'm');
    env = pattern.test(env) ? env.replace(pattern, () => line) : `${env.trimEnd()}\n${line}\n`;
  }
  writeFileSync('.env', env, { mode: 0o600 });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  res.setHeader('content-type', 'text/html; charset=utf-8');
  if (url.pathname === '/') {
    return res.end(`<h1>Register Kobi</h1><form method="post" action="${attr(action)}"><input type="hidden" name="manifest" value="${attr(JSON.stringify(manifest))}"><button>Continue to GitHub</button></form>`);
  }
  if (url.pathname !== '/callback' || url.searchParams.get('state') !== state) { res.statusCode = 400; return res.end('Unexpected request'); }
  try {
    const r = await fetch(`https://api.github.com/app-manifests/${encodeURIComponent(url.searchParams.get('code'))}/conversions`, {
      method: 'POST', headers: { accept: 'application/vnd.github+json', 'user-agent': 'kobi-github-app' }
    });
    if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
    const app = await r.json();
    save({ PUBLIC_URL: root, GITHUB_APP_ID: app.id, GITHUB_APP_SLUG: app.slug, GITHUB_WEBHOOK_SECRET: app.webhook_secret, GITHUB_PRIVATE_KEY: app.pem });
    res.end('<h1>Kobi is registered</h1><p>The credentials are in .env. You can close this tab.</p>');
    console.log(`Saved credentials to .env. Install the app at ${app.html_url}/installations/new`);
    server.close();
    server.closeIdleConnections();
  } catch (e) {
    res.statusCode = 502;
    res.end('Registration failed. See the terminal.');
    console.error(e.message);
  }
}).listen(PORT, 'localhost', () => console.log(`Open http://localhost:${PORT} to register the app on GitHub.`));
