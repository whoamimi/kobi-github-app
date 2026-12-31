// Every badge Kobi can issue, with a sample of each. The certificate badges are drawn by Kobi Core
// (kobi/badges.py, certificate_badge), so their samples must match what it draws.
import { benchmarkBadge, pill, reportBadge, fileBadge, THEMES } from './badge.js';
import { BENCHMARKS } from './benchmarks.js';

const report = {
  score: 8.7, status: 'Certified', humanShare: 0.86, issuedAt: '2026-12-31T10:00:00Z',
  files: [{ path: 'posts/my-post.md', commits: 7, humanShare: 0.86 }]
};

const HISTORY = { family: 'Contribution history', basis: 'Git commits, read from GitHub' };
const repository = [
  { code: 'KR-FR', name: 'Full record', ...HISTORY, path: '.svg', svg: () => reportBadge(report),
    metrics: ['Traceability score, 0 to 10', 'Human share of commits'],
    notes: 'The default. 7 and above is Certified, 5 and above Needs review, and lower is Draft. The colour follows the status.' },
  { code: 'KR-TS', name: 'Traceability score', ...HISTORY, path: '.svg?show=score', svg: () => reportBadge(report, { show: 'score' }),
    metrics: ['Traceability score, 0 to 10'],
    notes: 'Five weighted signals: attributable authorship 30, accountable human on AI work 25, pull requests 25, signatures 10, consistent records 10.' },
  { code: 'KR-HS', name: 'Human share', ...HISTORY, path: '.svg?show=human', svg: () => reportBadge(report, { show: 'human' }),
    metrics: ['(Human + half of AI-assisted) ÷ attributed commits'],
    notes: 'Unattributed commits, merges and automation are left out. AI use that nobody recorded counts as human.' },
  { code: 'KR-FS', name: 'File record', ...HISTORY, path: '.svg?file=PATH', svg: () => fileBadge(report, report.files[0].path),
    metrics: ['Human share of the commits that changed one file'],
    notes: 'For a post or paper kept in the repository. The file must be listed on the certificate, which shows up to 12.' }
];

// Sample results, in the order each benchmark reports them
const BENCHMARK_ROWS = {
  attribution: ['KB-CA', ['0.91'], 'Mean of the F1 scores of each label, such as human and AI.'],
  provenance: ['KB-PP', ['90%'], 'Attributions still present after a document was converted, out of those before.'],
  citations: ['KB-CI', ['80%', '66.7%'], 'Supported citations, out of those made and out of those required.'],
  authorisation: ['KB-AA', ['2.5%'], 'Lower is better. Measured from real commits when the repository declares which files agents may edit.'],
  disclosure: ['KB-DA', ['0.94'], 'Compares disclosed AI use with actual AI use.'],
  reproducibility: ['KB-RR', ['75%'], 'Results that could be reproduced, out of those tried.'],
  tamper: ['KB-TA', ['95%'], 'Altered records that were noticed, out of all altered records.'],
  uncertainty: ['KB-EU', ['0.12', '92%'], 'A lower Brier score is better. Selective accuracy covers only the answers given.']
};
const METRICS = { attribution: ['Macro F1'], provenance: ['Retention rate'], citations: ['Precision', 'Recall'], authorisation: ['Violation rate'], disclosure: ['Disclosure F1'], reproducibility: ['Success rate'], tamper: ['Detection rate'], uncertainty: ['Brier score', 'Selective accuracy'] };
const benchmarks = BENCHMARKS.map(({ id, label }) => {
  const [code, values, notes] = BENCHMARK_ROWS[id];
  const measured = id === 'authorisation';
  return {
    code, name: label, family: 'Integrity benchmarks', basis: measured ? 'Commits, or .kobi/evals.json' : 'Labelled cases in .kobi/evals.json',
    path: `/${id}.svg`, metrics: METRICS[id], notes,
    svg: () => benchmarkBadge({ label, state: 'evaluated', cases: 40, source: measured ? 'commit history' : 'repository cases', results: METRICS[id].map((metric, i) => ({ metric, display: values[i] })) })
  };
});

const SIGNING = { family: 'Signing and registry', basis: 'DSSE, in-toto and Ed25519' };
const TRUST = { family: 'Contribution attribution', basis: 'Signed evidence record' };
const signed = [
  { code: 'KC-CI', name: 'Cryptographic integrity', show: 'integrity', ...SIGNING, metrics: ['Verified, unverified, failed or revoked'],
    notes: 'The default. Checked each time the badge is drawn. If it fails, or the certificate is revoked, every other KC badge shows this one instead.',
    sample: { eyebrow: 'Integrity', caption: 'Unaltered since issue', value: 'Verified', label: 'Kobi integrity: Verified. Unaltered since issue.' } },
  { code: 'KC-ID', name: 'Identity', show: 'identity', family: 'Identity', basis: 'Git commit signatures', metrics: ['Commits with a verified signature ÷ commits read'],
    notes: 'Shows whose credentials were used, not who wrote the content.',
    sample: { eyebrow: 'Identity', caption: 'Commits signed', value: '96/103', label: 'Kobi identity: 96 of 103 commits have a verified signature. This does not show who wrote the content.' } },
  { code: 'KC-CA', name: 'Contribution attribution', show: 'attribution', ...TRUST, metrics: ['Human share', 'Confidence', 'Unattributed commits'],
    notes: 'The same rules as KR-HS, fixed at the certified commit.',
    sample: { eyebrow: 'Attribution', caption: 'High confidence · 3 unknown', share: 0.86, label: 'Kobi attribution: 86% human, 14% AI, by declared evidence. 3 commits unattributed. Confidence high.' } },
  { code: 'KC-FC', name: 'Factual correctness', show: 'factual', family: 'Factual correctness', basis: 'Signed attestations', metrics: ['Supporting evaluations ÷ independent evaluations'],
    notes: 'Not evaluated until a registered, independent evaluator signs a result. Kobi cannot vouch for this itself.',
    sample: { eyebrow: 'Factual correctness', caption: 'Evaluations in support', value: '2/2', label: 'Kobi factual correctness: 2/2 independent evaluations support the content they examined.' } },
  { code: 'KC-TR', name: 'Traceability', show: 'traceability', ...TRUST, metrics: ['Traceability score, 0 to 10', 'Human share of commits'],
    notes: 'The full record, fixed at the certified commit.', svg: () => reportBadge(report) },
  { code: 'KC-EC', name: 'Evidence coverage', show: 'coverage', ...TRUST, metrics: ['Commits examined ÷ commits on the branch'],
    notes: 'Kobi reads the latest 300 commits by default.',
    sample: { eyebrow: 'Evidence coverage', caption: 'Commits examined', value: '103/103', label: 'Kobi coverage: 103 of 103 commits were examined.' } },
  { code: 'KC-UR', name: 'Uncertainty range', show: 'uncertainty', ...TRUST, metrics: ['Lowest and highest possible human share'],
    notes: 'Bounds from what is missing, not a statistical estimate. A commit that is human only for lack of an AI marker is doubted too.',
    sample: { eyebrow: 'Uncertainty', caption: 'Human share, declared evidence', value: '0%-86%', label: 'Kobi uncertainty: the human share is 0% to 86%, depending on what the evidence leaves open.' } },
  { code: 'KC-IS', name: 'Issuer', show: 'issuer', ...SIGNING, metrics: ['Whether the signing key is trusted', 'Issuer name'],
    notes: 'Says nothing about the content.',
    sample: { eyebrow: 'Issuer', caption: 'Kobi', value: 'Trusted', label: 'Kobi issuer: signed with a trusted key of Kobi. This says nothing about the content.' } },
  { code: 'KC-ST', name: 'Status', show: 'status', ...SIGNING, metrics: ['Active or unknown', 'Date checked'],
    notes: 'Whether the issuer has withdrawn the certificate. A revoked one shows KC-CI.',
    sample: { eyebrow: 'Status', caption: 'Not revoked, Dec 31, 2026', value: 'Active', label: 'Kobi status: Active. Not revoked, Dec 31, 2026.' } },
  { code: 'KC-EV', name: 'Evaluators', show: 'evaluations', family: 'Evaluators', basis: 'Signed evaluation records', metrics: ['Evaluations passed ÷ evaluations run'],
    notes: 'Formal proofs, reproduced files, citation records and assessments. Each covers only its own scope.',
    sample: { eyebrow: 'Evaluators', caption: 'Passed within their scope', value: '2/3', label: 'Kobi evaluators: 2/3 passed, each within its own scope. This does not show that the content is right.' } }
].map(({ sample, svg, ...row }) => ({ ...row, path: `?show=${row.show}`, svg: svg ?? (() => pill({ theme: THEMES.blueprint, ...sample })) }));

/** Each group has badges with a common address. `path` is what follows it. */
export const CATALOGUE = [
  { id: 'repository', title: 'Repository badges', address: '/badge/OWNER/REPO', about: 'For any public repository. No installation needed.', badges: repository },
  { id: 'benchmarks', title: 'Benchmark badges', address: '/badge/OWNER/REPO', about: 'Computed from labelled cases that a repository supplies, and marked self-reported. Without cases they read "Not evaluated".', badges: benchmarks },
  { id: 'signed', title: 'Signed certificate badges', address: '/v1/certificates/ID/badge.svg', about: 'For one signed certificate from Kobi Core. Each shows a single property, so that a good result in one is not read as a good result in another.', badges: signed }
];

const samples = new Map(CATALOGUE.flatMap((g) => g.badges.map((b) => [b.code, b.svg])));

/** The sample of a badge as SVG, or null. */
export const sampleBadge = (code) => samples.get(code)?.() ?? null;
