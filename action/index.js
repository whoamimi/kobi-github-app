// Entry point of the GitHub Action in action.yml. It has no dependencies, so there is nothing to build.
import { randomUUID } from 'node:crypto';
import { appendFileSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { badgeMarkdown, insertBadges } from './readme.js';

const input = (name) => (process.env[`INPUT_${name.toUpperCase()}`] ?? '').trim();
const append = (variable, text) => { if (process.env[variable]) appendFileSync(process.env[variable], text); };
const output = (name, value) => { const end = randomUUID(); append('GITHUB_OUTPUT', `${name}<<${end}\n${value ?? ''}\n${end}\n`); };
const say = (level, message) => console.log(`::${level}::${String(message).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A')}`);

/** The first audit of a large repository can take a minute, and may be cut off before it is cached. */
async function audit(url) {
  for (let attempt = 1; ; attempt++) {
    let problem;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(90e3), headers: { 'user-agent': 'kobi-action' } });
      if (res.ok) return await res.json();
      if (res.status === 404) throw Object.assign(new Error('Kobi cannot see this repository. A private one needs the GitHub App and "publicBadge": true in .kobi/config.json.'), { final: true });
      problem = `Kobi answered ${res.status}.`;
    } catch (e) {
      if (e.final) throw e;
      problem = `Kobi could not be reached: ${e.message}`;
    }
    if (attempt === 3) throw new Error(problem);
    await sleep(attempt * 5000);
  }
}

function writeReadme(file, markdown) {
  const root = realpathSync(process.env.GITHUB_WORKSPACE ?? '.');
  let path;
  try { path = realpathSync(resolve(root, file)); } catch { throw new Error(`There is no ${file}. Run actions/checkout before this step.`); }
  if (!path.startsWith(root + sep)) throw new Error('"readme" must be a file in the repository.');
  const before = readFileSync(path, 'utf8');
  const after = insertBadges(before, markdown);
  if (after !== before) writeFileSync(path, after);
  return after !== before;
}

async function main() {
  const repository = input('repository');
  if (!/^[a-z\d][a-z\d-]{0,38}\/[\w.-]{1,100}$/i.test(repository)) throw new Error('"repository" must look like owner/repo.');
  const serviceUrl = input('service-url').replace(/\/+$/, '');
  if (!/^https:\/\/[^\s()<>"]+$/.test(serviceUrl)) throw new Error('"service-url" must be an https address.');
  const minimum = input('minimum-score') === '' ? null : Number(input('minimum-score'));
  if (minimum !== null && !(minimum >= 0 && minimum <= 10)) throw new Error('"minimum-score" must be a number from 0 to 10.');

  const markdown = badgeMarkdown({ badges: input('badges'), theme: input('theme'), repository, serviceUrl });
  output('changed', input('readme') ? writeReadme(input('readme'), markdown) : false);
  output('certificate', `${serviceUrl}/c/${repository}`);

  let report;
  try {
    report = await audit(`${serviceUrl}/api/audit/${repository}`);
  } catch (e) {
    // The badges do not depend on the result, so only a required score makes this a failure.
    if (minimum !== null) throw e;
    say('warning', e.message);
    return;
  }
  const { score, status, humanShare } = report;
  output('score', score);
  output('status', status);
  output('human-share', humanShare);
  append('GITHUB_STEP_SUMMARY', `${markdown}\n\nTraceability of the default branch: ${score ?? 'not enough evidence'}${score === null ? '' : ' of 10'} (${status === 'Certified' ? 'Traceable' : status}).\n`);
  if (minimum !== null && !(typeof score === 'number' && score >= minimum)) throw new Error(`The traceability score is ${score ?? 'missing'}. This workflow requires at least ${minimum}.`);
}

main().catch((e) => { say('error', e.message); process.exitCode = 1; });
