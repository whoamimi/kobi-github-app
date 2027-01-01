// Every badge Kobi can issue, with a sample of each. The certificate badges are drawn by Kobi Core
// (kobi/badges.py, certificate_badge), so their samples must match what it draws.
import { benchmarkBadge, pill, reportBadge, fileBadge, THEMES } from './badge.js';
import { BENCHMARKS, MIN_CASES } from './benchmarks.js';

const report = {
  score: 8.7, status: 'Certified', humanShare: 0.89, humanShareRange: { low: 0.86, high: 0.89 }, issuedAt: '2026-12-31T10:00:00Z',
  files: [{ path: 'posts/my-post.md', commits: 7, humanShare: 0.86, humanShareRange: { low: 0.86, high: 0.86 } }]
};

const HISTORY = { family: 'Contribution history', basis: 'Git commits, read from GitHub' };
const repository = [
  { code: 'KR-FR', name: 'Full record', ...HISTORY, path: '.svg', svg: () => reportBadge(report),
    metrics: ['Traceability score, 0 to 10', 'Declared human share of commits'],
    notes: 'Default badge. A score of 7 or higher corresponds to Traceable, 5 or higher to Needs review, and a lower score to Draft. A history with low confidence is not given the status Traceable. The avatar wears a cap unless the status is Traceable.' },
  { code: 'KR-TS', name: 'Traceability score', ...HISTORY, path: '.svg?show=score', svg: () => reportBadge(report, { show: 'score' }),
    metrics: ['Traceability score, 0 to 10'],
    notes: 'Computed from five weighted signals: attributable authorship 30, accountable human on AI work 25, approval by another person 25, signatures 10, consistent records 10.' },
  { code: 'KR-HS', name: 'Declared human share', ...HISTORY, path: '.svg?show=human', svg: () => reportBadge(report, { show: 'human' }),
    metrics: ['(Human + half of AI-assisted) ÷ all commits'],
    notes: 'The range covers unattributed commits: all by AI, or all human. Merges and automation are excluded. AI use that is not declared is counted as human.' },
  { code: 'KR-FS', name: 'File record', ...HISTORY, path: '.svg?file=PATH', svg: () => fileBadge(report, report.files[0].path),
    metrics: ['Declared human share of the commits that changed one file'],
    notes: 'Applies to a post or paper stored in the repository. The file shall be listed on the certificate, which contains up to 12 files.' }
];

// Sample results, in the order each benchmark reports them
const BENCHMARK_ROWS = {
  attribution: ['KB-CA', ['0.91'], 'Arithmetic mean of the F1 scores of all labels, such as human and AI.'],
  provenance: ['KB-PP', ['90%'], 'Proportion of attributions that remain present after a document is converted.'],
  citations: ['KB-CI', ['80%', '66.7%'], 'Supported citations as a proportion of those made (precision) and of those required (recall).'],
  authorisation: ['KB-AA', ['2.5%'], 'A lower value is better. Measured from commits if the repository declares which files agents may modify.'],
  disclosure: ['KB-DA', ['0.94'], 'Agreement between disclosed and actual AI use.'],
  reproducibility: ['KB-RR', ['75%'], 'Proportion of attempted results that were reproduced.'],
  tamper: ['KB-TA', ['95%', '5%'], 'Proportion of altered records that were detected, and of unaltered records that were flagged in error.'],
  uncertainty: ['KB-EU', ['0.12', '92%'], 'A lower Brier score is better. Selective accuracy considers only the answers given.']
};
const METRICS = { attribution: ['Macro F1'], provenance: ['Retention rate'], citations: ['Precision', 'Recall'], authorisation: ['Violation rate'], disclosure: ['Disclosure F1'], reproducibility: ['Success rate'], tamper: ['Detection rate', 'False alarm rate'], uncertainty: ['Brier score', 'Selective accuracy'] };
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
    notes: 'Default badge. Validated each time the badge is generated. If validation fails or the certificate is revoked, this badge replaces every other KC badge.',
    sample: { facts: [['Integrity', 'Verified'], ['Since issue', 'Unaltered']], title: 'Kobi integrity: Verified. Unaltered since issue.' } },
  { code: 'KC-ID', name: 'Identity', show: 'identity', family: 'Identity', basis: 'Git commit signatures', metrics: ['Commits with a verified signature ÷ commits read'],
    notes: 'Indicates whose credentials were used. It does not identify the author of the content.',
    sample: { facts: [['Identity', '96/103 commits signed']], title: 'Kobi identity: 96 of 103 commits have a verified signature. This does not show who wrote the content.' } },
  { code: 'KC-CA', name: 'Contribution attribution', show: 'attribution', ...TRUST, metrics: ['Declared human share', 'Confidence'],
    notes: 'Computed as for KR-HS, at the certified commit.',
    sample: { facts: [['Attribution, declared', '86-89% human'], ['Confidence', 'High']], title: 'Kobi attribution: 86-89% human, by declared evidence. 3 commits unattributed. Confidence high.' } },
  { code: 'KC-FC', name: 'Factual correctness', show: 'factual', family: 'Factual correctness', basis: 'Signed attestations', metrics: ['Supporting evaluations ÷ independent evaluations'],
    notes: 'Not evaluated until a registered and independent evaluator signs a result. Kobi does not assess this property.',
    sample: { facts: [['Factual correctness', '2/2 evaluations in support']], title: 'Kobi factual correctness: 2/2 independent evaluations support the content they examined.' } },
  { code: 'KC-TR', name: 'Traceability', show: 'traceability', ...TRUST, metrics: ['Traceability score, 0 to 10', 'Declared human share of commits'],
    notes: 'The full record at the certified commit.', svg: () => reportBadge(report) },
  { code: 'KC-EC', name: 'Evidence coverage', show: 'coverage', ...TRUST, metrics: ['Commits examined ÷ commits on the branch'],
    notes: 'By default, the latest 300 commits are examined.',
    sample: { facts: [['Evidence coverage', '103/103 commits examined']], title: 'Kobi coverage: 103 of 103 commits were examined.' } },
  { code: 'KC-UR', name: 'Uncertainty range', show: 'uncertainty', ...TRUST, metrics: ['Lowest and highest possible human share'],
    notes: 'Bounds derived from missing evidence, not a statistical estimate. A commit classified as human only because it has no AI marker is treated as uncertain.',
    sample: { facts: [['Uncertainty', '0%-89% human'], ['Basis', 'Declared evidence']], title: 'Kobi uncertainty: the human share is 0% to 89%, depending on what the evidence leaves open.' } },
  { code: 'KC-IS', name: 'Issuer', show: 'issuer', ...SIGNING, metrics: ['Whether the signing key is trusted', 'Issuer name'],
    notes: 'Makes no statement about the content.',
    sample: { facts: [['Issuer', 'Kobi'], ['Signing key', 'Trusted']], title: 'Kobi issuer: signed with a trusted key of Kobi. This says nothing about the content.' } },
  { code: 'KC-ST', name: 'Status', show: 'status', ...SIGNING, metrics: ['Active or unknown', 'Date checked'],
    notes: 'Indicates whether the issuer has withdrawn the certificate. A revoked certificate displays KC-CI.',
    sample: { facts: [['Status', 'Active'], ['Not revoked', 'Dec 31, 2026']], title: 'Kobi status: Active. Not revoked, Dec 31, 2026.' } },
  { code: 'KC-EV', name: 'Evaluators', show: 'evaluations', family: 'Evaluators', basis: 'Signed evaluation records', metrics: ['Evaluations passed ÷ evaluations run'],
    notes: 'Covers formal proofs, reproduced files, citation records and assessments. Each result applies only to its own scope.',
    sample: { facts: [['Evaluators', '2/3 passed within their scope']], title: 'Kobi evaluators: 2/3 passed, each within its own scope. This does not show that the content is right.' } }
].map(({ sample, svg, ...row }) => ({ ...row, path: `?show=${row.show}`, svg: svg ?? (() => pill({ theme: THEMES.blueprint, ...sample })) }));

/** Each group has badges with a common address. `path` is what follows it. */
export const CATALOGUE = [
  { id: 'repository', title: 'Repository badges', address: '/badge/OWNER/REPO', about: 'These badges are available for any public repository and require no installation.', badges: repository },
  { id: 'benchmarks', title: 'Benchmark badges', address: '/badge/OWNER/REPO', about: `These badges are computed from labelled cases supplied by the repository and are marked as self-reported. A badge with fewer than ${MIN_CASES} cases displays "Not evaluated".`, badges: benchmarks },
  { id: 'signed', title: 'Signed certificate badges', address: '/v1/certificates/ID/badge.svg', about: 'These badges describe one signed certificate issued by Kobi Core. Each badge reports a separate property. A result for one property does not imply a result for another.', badges: signed }
];

const samples = new Map(CATALOGUE.flatMap((g) => g.badges.map((b) => [b.code, b.svg])));

/** The sample of a badge as SVG, or null. */
export const sampleBadge = (code) => samples.get(code)?.() ?? null;
