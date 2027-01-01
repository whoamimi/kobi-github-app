import { createHmac, timingSafeEqual } from 'node:crypto';
import { auditPull, auditRepo } from './audit.js';
import { aiSpan, percent, span, statusLabel } from './badge.js';

export function validSignature(secret, body, header) {
  if (!secret || !header) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const cell = (v) => String(v).replace(/[|\\`<>\[\]@]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\s+/g, ' ');
/** Commits nobody can be named for could be by either, so both sides are given as a range. */
const split = ({ counts: c, humanShareRange: r }) => (c.human + c.assisted + c.ai === 0 ? 'No attributable commits'
  : `Human ${span(r)} · AI ${aiSpan(r)} (declared)`);
const countsTable = (c) => [
  '| Human | AI-assisted | AI agent | Unattributed | Automation |', '|---|---|---|---|---|',
  `| ${c.human} | ${c.assisted} | ${c.ai} | ${c.unknown} | ${c.automation} |`].join('\n');

export function repoCheck(r, publicUrl, signed = null) {
  const benches = r.benchmarks.filter((b) => b.state === 'evaluated');
  return {
    conclusion: r.status === 'Certified' ? 'success' : 'neutral',
    details_url: `${publicUrl}/c/${r.repo.fullName}`,
    output: {
      title: `${statusLabel(r.status)}${r.score === null ? '' : ` · ${r.score.toFixed(1)}/10`} · ${split(r)}`,
      summary: [
        r.configError && `**\`.kobi/config.json\` was ignored:** ${cell(r.configError)}\n`,
        countsTable(r.counts), '',
        '| Signal | Result |', '|---|---|',
        ...r.signals.map((s) => `| ${s.label} | ${s.value === null ? 'n/a' : percent(s.value)} (${s.detail}) |`), '',
        `Confidence: ${r.confidence}. Certificate ${r.certificate}, issued at commit ${r.repo.head?.slice(0, 7) ?? 'none'}.`,
        signed && `\nSigned certificate: [${signed.id}](${signed.url}). The signature demonstrates that the record has not been altered. It does not demonstrate that the content is correct.`
      ].filter((l) => l !== null && l !== false).join('\n'),
      ...(benches.length && {
        text: ['| Benchmark | Result | Cases |', '|---|---|---|',
          ...benches.map((b) => `| ${b.label} | ${b.results.map((x) => `${x.metric} ${x.display}`).join(', ')} | ${b.cases} |`)].join('\n')
      })
    }
  };
}

export function pullCheck(p) {
  const b = p.boundary;
  let conclusion = 'neutral';
  let title = split(p);
  const notes = [];
  if (p.configError) {
    conclusion = 'failure';
    title = 'Invalid .kobi/config.json on the base branch';
    notes.push(`Agent boundaries could not be enforced: ${cell(p.configError)}.`);
  } else if (b?.violations.length) {
    conclusion = 'failure';
    title = `${b.violations.length} of ${b.edits} AI commits modified files outside the permitted boundary`;
    notes.push('| Commit | Tool | Files outside the boundary |', '|---|---|---|',
      ...b.violations.slice(0, 50).map((v) => `| ${v.sha.slice(0, 7)} | ${cell(v.tool)} | ${v.paths.slice(0, 5).map(cell).join(', ')}${v.paths.length > 5 ? ` and ${v.paths.length - 5} more` : ''} |`));
  } else if (b && !b.complete) {
    // GitHub lets neutral satisfy a required check, so anything softer would let a large change skip the policy.
    conclusion = 'failure';
    title = 'Too large to check against the agent boundary';
    notes.push('No violation was found in the part that Kobi examined. GitHub does not list every commit or file of a change of this size. The pull request should be divided into smaller ones or reviewed manually.');
  } else if (b && !b.edits) {
    conclusion = 'success';
    notes.push('The pull request contains no AI commits to check against the agent boundary.');
  } else if (b) {
    conclusion = 'success';
    notes.push(`All ${b.edits} AI commits complied with the permitted boundary.`);
  }
  return { conclusion, output: { title, summary: [countsTable(p.counts), '', ...notes].join('\n') } };
}

/** The open pull request whose head is this commit. GitHub leaves `pull_requests` empty in check events for forks. */
async function findPull(gh, fullName, sha, token) {
  for (let page = 1; page <= 3; page++) {
    const open = await gh.request(`/repos/${fullName}/pulls?state=open&sort=updated&direction=desc&per_page=100&page=${page}`, { token });
    const pull = open.find((p) => p.head.sha === sha);
    if (pull) return pull;
    if (open.length < 100) break;
  }
  return null;
}

const ignored = { result: 'ignored' };

const FIRST_CHECKS = 5; // Audits run side by side, and the host stops them after a minute.

/** Every repository a delivery is about, including those just added to or removed from an installation. */
export const affectedRepos = (payload) =>
  [payload.repository, ...['repositories', 'repositories_added', 'repositories_removed'].flatMap((key) => payload[key] ?? [])]
    .map((r) => r?.full_name).filter(Boolean);

/** Repositories that Kobi can read from now on. The rest of a long list gets its first check on the next push. */
function newRepos(event, { action, repositories = [], repositories_added: added = [] }) {
  if (event === 'installation' && (action === 'created' || action === 'unsuspend')) return repositories;
  return event === 'installation_repositories' && action === 'added' ? added : [];
}

/**
 * Gives each new repository a provenance check on its latest commit, so that there is a result before the first push.
 * No signed certificate is requested: those are permanent, and are only for pushes.
 */
async function welcome(repos, { gh, publicUrl, log, installation }) {
  const token = await gh.installationToken(installation);
  await Promise.all(repos.slice(0, FIRST_CHECKS).map(async ({ full_name: fullName }) => {
    try {
      const { default_branch: branch } = await gh.request(`/repos/${fullName}`, { token });
      const [head] = await gh.request(`/repos/${fullName}/commits?sha=${encodeURIComponent(branch)}&per_page=1`, { token });
      if (head) await (await openChecks([provenanceCheck({ gh, fullName, sha: head.sha, token, publicUrl })], { gh, fullName, token, log }))();
    } catch (e) {
      if (e.status !== 409) log.error(e); // 409: the repository has no commits yet
    }
  }));
}

// Check runs are visible only to people who can already read the repository.
const provenanceCheck = ({ gh, fullName, sha, token, publicUrl, certify }) => ({
  name: 'Kobi / provenance', sha, failed: 'neutral',
  run: async () => {
    const [owner, repo] = fullName.split('/');
    const [report, signed] = await Promise.all([auditRepo(gh, { owner, repo, token, publicOnly: false }), certify?.(fullName)]);
    return repoCheck(report, publicUrl, signed);
  }
});

/** Opens the checks on GitHub. Returns a function that completes them and never rejects. */
async function openChecks(checks, { gh, fullName, token, log }) {
  const path = `/repos/${fullName}/check-runs`;
  for (const check of checks) {
    check.id = (await gh.request(path, { method: 'POST', token, body: { name: check.name, head_sha: check.sha, status: 'in_progress' } })).id;
  }
  const close = async ({ id, failed, run }) => {
    let result;
    try { result = await run(); } catch (e) {
      log.error(e);
      result = { conclusion: failed, output: { title: 'Kobi could not finish this check', summary: 'GitHub returned an incomplete response. The check may be repeated by selecting Re-run.' } };
    }
    await gh.request(`${path}/${id}`, { method: 'PATCH', token, body: { status: 'completed', ...result } });
  };
  return () => Promise.all(checks.map((c) => close(c).catch((e) => log.error(e))));
}

/**
 * Opens the checks an event calls for. When there are any, `finish` runs the audits and never rejects.
 * @param certify optional, from core.js
 */
export async function handleWebhook(event, payload, { gh, publicUrl, log = console, certify }) {
  // Marketplace requires publishers to be notified of plan changes. Kobi is free, so a log entry is enough.
  if (event === 'marketplace_purchase') {
    log.info(`Marketplace plan ${payload.action}: ${payload.marketplace_purchase?.account?.login} (${payload.marketplace_purchase?.plan?.name})`);
    return { result: 'logged' };
  }
  const fullName = payload.repository?.full_name;
  const installation = payload.installation?.id;
  if (event === 'installation' || event === 'installation_repositories') {
    if (!installation) return ignored;
    gh.forgetToken(installation);
    const repos = newRepos(event, payload);
    if (!repos.length) return { result: 'updated' };
    return { result: 'started', finish: () => welcome(repos, { gh, publicUrl, log, installation }).catch((e) => log.error(e)) };
  }
  if (!fullName || !installation) return ignored;

  let job = null; // { push, pull, sha }: `push` is the commit to report on, `sha` a pull request still to be found
  if (event === 'push' && !payload.deleted && payload.ref === `refs/heads/${payload.repository.default_branch}`) job = { push: payload.after };
  if (event === 'pull_request' && ['opened', 'reopened', 'synchronize', 'edited'].includes(payload.action)) {
    // "edited" matters only when the base branch, and so the policy, changed.
    if (payload.action !== 'edited' || payload.changes?.base) job = { pull: payload.pull_request };
  }
  if (event === 'check_run' && payload.action === 'rerequested') {
    const { name, pull_requests: pulls, head_sha: sha } = payload.check_run;
    job = name === 'Kobi / agent boundary' ? { pull: pulls?.[0], sha } : { push: sha };
  }
  // "Re-run all checks". GitHub sends this to every app that can write checks, without a subscription.
  if (event === 'check_suite' && payload.action === 'rerequested') {
    const { head_branch: branch, pull_requests: pulls, head_sha: sha } = payload.check_suite;
    job = { push: branch === payload.repository.default_branch && sha, pull: pulls?.[0], sha };
  }
  if (!job) return ignored;

  const token = await gh.installationToken(installation);
  const pull = job.pull ?? (job.sha && await findPull(gh, fullName, job.sha, token));
  const checks = [
    pull && {
      name: 'Kobi / agent boundary', sha: pull.head.sha, failed: 'failure',
      run: async () => pullCheck(await auditPull(gh, { fullName, number: pull.number, baseRef: pull.base.ref, token }))
    },
    // Certificates are public and permanent, so private repositories never get one from here.
    job.push && provenanceCheck({ gh, fullName, sha: job.push, token, publicUrl, certify: payload.repository.private === false ? certify : undefined })
  ].filter(Boolean);
  if (!checks.length) return ignored;

  return { result: 'started', finish: await openChecks(checks, { gh, fullName, token, log }) };
}
