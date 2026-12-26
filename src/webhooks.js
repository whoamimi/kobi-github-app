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
    notes.push('This pull request is too large to check every AI commit against the agent boundary.');
  } else if (b) {
    conclusion = 'success';
    notes.push(`All ${b.edits} AI commits stayed inside the permitted boundary.`);
  }
  return { conclusion, output: { title, summary: [countsTable(p.counts), '', ...notes].join('\n') } };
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

  let job = null;
  if (event === 'push' && !payload.deleted && payload.ref === `refs/heads/${payload.repository.default_branch}`) job = { push: true };
  if (event === 'pull_request' && ['opened', 'reopened', 'synchronize', 'edited'].includes(payload.action)) {
    // "edited" matters only when the base branch, and so the policy, changed.
    if (payload.action !== 'edited' || payload.changes?.base) job = { pull: payload.pull_request };
  }
  if (event === 'check_run' && payload.action === 'rerequested') {
    const pull = payload.check_run.pull_requests?.[0];
    job = payload.check_run.name === 'Kobi / agent boundary' ? pull && { pull } : { push: true };
  }
  if (!job) return 'ignored';

  const token = await gh.installationToken(installation);
  const post = (name, sha, check) => gh.request(`/repos/${fullName}/check-runs`, {
    method: 'POST', token, body: { name, head_sha: sha, status: 'completed', ...check }
  });
  if (job.pull) {
    const result = await auditPull(gh, { fullName, number: job.pull.number, baseSha: job.pull.base.sha, token });
    await post('Kobi / agent boundary', job.pull.head.sha, pullCheck(result));
  } else {
    // Check runs are visible only to people who can already read the repository.
    const report = await auditRepo(gh, { owner, repo, token, publicOnly: false });
    if (!report.repo.head) return 'ignored';
    await post('Kobi / provenance', report.repo.head, repoCheck(report, publicUrl));
  }
  return 'checked';
}
