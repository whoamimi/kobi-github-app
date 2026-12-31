import { createHmac, timingSafeEqual } from 'node:crypto';
import { auditPull, auditRepo } from './audit.js';
import { percent, aiPercent } from './badge.js';

export function validSignature(secret, body, header) {
  if (!secret || !header) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

const cell = (v) => String(v).replace(/[|\\`<>\[\]@]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\s+/g, ' ');
const split = (share) => (share === null ? 'No attributable commits' : `Human ${percent(share)} · AI ${aiPercent(share)}`);
const countsTable = (c) => [
  '| Human | AI-assisted | AI agent | Unattributed | Automation |', '|---|---|---|---|---|',
  `| ${c.human} | ${c.assisted} | ${c.ai} | ${c.unknown} | ${c.automation} |`].join('\n');

export function repoCheck(r, publicUrl) {
  const benches = r.benchmarks.filter((b) => b.state === 'evaluated');
  return {
    conclusion: r.status === 'Certified' ? 'success' : 'neutral',
    details_url: `${publicUrl}/c/${r.repo.fullName}`,
    output: {
      title: `${r.status}${r.score === null ? '' : ` · ${r.score.toFixed(1)}/10`} · ${split(r.humanShare)}`,
      summary: [
        r.configError && `**\`.kobi/config.json\` was ignored:** ${cell(r.configError)}\n`,
        countsTable(r.counts), '',
        '| Signal | Result |', '|---|---|',
        ...r.signals.map((s) => `| ${s.label} | ${s.value === null ? 'n/a' : percent(s.value)} (${s.detail}) |`), '',
        `Confidence: ${r.confidence}. Certificate ${r.certificate}.`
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
  let title = split(p.humanShare);
  const notes = [];
  if (p.configError) {
    conclusion = 'failure';
    title = 'Invalid .kobi/config.json on the base branch';
    notes.push(`Agent boundaries could not be enforced: ${cell(p.configError)}.`);
  } else if (b?.violations.length) {
    conclusion = 'failure';
    title = `${b.violations.length} of ${b.edits} AI commits edited files outside the permitted boundary`;
    notes.push('| Commit | Tool | Files outside the boundary |', '|---|---|---|',
      ...b.violations.slice(0, 50).map((v) => `| ${v.sha.slice(0, 7)} | ${cell(v.tool)} | ${v.paths.slice(0, 5).map(cell).join(', ')}${v.paths.length > 5 ? ` and ${v.paths.length - 5} more` : ''} |`));
  } else if (b && !b.complete) {
    // GitHub lets neutral satisfy a required check, so anything softer would let a large change skip the policy.
    conclusion = 'failure';
    title = 'Too large to check against the agent boundary';
    notes.push('No violation was found in the part Kobi could read, but GitHub does not list every commit or file of a change this large. Split the pull request, or review it by hand.');
  } else if (b && !b.edits) {
    conclusion = 'success';
    notes.push('No AI commits to check against the agent boundary.');
  } else if (b) {
    conclusion = 'success';
    notes.push(`All ${b.edits} AI commits stayed inside the permitted boundary.`);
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

export async function handleWebhook(event, payload, { gh, publicUrl, log = console }) {
  // Marketplace requires publishers to be notified of plan changes. Kobi is free, so a log entry is enough.
  if (event === 'marketplace_purchase') {
    log.info(`Marketplace plan ${payload.action}: ${payload.marketplace_purchase?.account?.login} (${payload.marketplace_purchase?.plan?.name})`);
    return 'logged';
  }
  const fullName = payload.repository?.full_name;
  const installation = payload.installation?.id;
  if (!fullName || !installation) return 'ignored';
  const [owner, repo] = fullName.split('/');

  let job = null; // { push, pull, sha }: `sha` when the pull request still has to be found
  if (event === 'push' && !payload.deleted && payload.ref === `refs/heads/${payload.repository.default_branch}`) job = { push: true };
  if (event === 'pull_request' && ['opened', 'reopened', 'synchronize', 'edited'].includes(payload.action)) {
    // "edited" matters only when the base branch, and so the policy, changed.
    if (payload.action !== 'edited' || payload.changes?.base) job = { pull: payload.pull_request };
  }
  if (event === 'check_run' && payload.action === 'rerequested') {
    const { name, pull_requests: pulls, head_sha: sha } = payload.check_run;
    job = name === 'Kobi / agent boundary' ? { pull: pulls?.[0], sha } : { push: true };
  }
  // "Re-run all checks". GitHub sends this to every app that can write checks, without a subscription.
  if (event === 'check_suite' && payload.action === 'rerequested') {
    const { head_branch: branch, pull_requests: pulls, head_sha: sha } = payload.check_suite;
    job = { push: branch === payload.repository.default_branch, pull: pulls?.[0], sha };
  }
  if (!job) return 'ignored';

  const token = await gh.installationToken(installation);
  const post = (name, sha, check) => gh.request(`/repos/${fullName}/check-runs`, {
    method: 'POST', token, body: { name, head_sha: sha, status: 'completed', ...check }
  });
  const pull = job.pull ?? (job.sha && await findPull(gh, fullName, job.sha, token));
  if (!pull && !job.push) return 'ignored';
  if (pull) {
    const result = await auditPull(gh, { fullName, number: pull.number, baseRef: pull.base.ref, token });
    await post('Kobi / agent boundary', pull.head.sha, pullCheck(result));
  }
  if (job.push) {
    // Check runs are visible only to people who can already read the repository.
    const report = await auditRepo(gh, { owner, repo, token, publicOnly: false });
    if (!report.repo.head) return 'ignored';
    await post('Kobi / provenance', report.repo.head, repoCheck(report, publicUrl));
  }
  return 'checked';
}
