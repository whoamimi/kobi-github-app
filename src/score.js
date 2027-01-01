// The traceability score rates how well a history can be followed, not how human it
// is. Penalising AI use would reward hiding it.

// The result is displayed as "Traceable". It keeps the name "Certified" in data, because published certificates and
// installed plugins read it.
const CERTIFIED = 7;
const NEEDS_REVIEW = 5;

const ratio = (part, whole) => (whole ? part / whole : null);

/** Records that contradict themselves. A missing signature is not a flag, a broken one is. */
export function integrityFlags(commits) {
  const flags = [];
  for (const { sha, commit } of commits) {
    if (['invalid', 'malformed_signature'].includes(commit.verification?.reason)) {
      flags.push({ sha, reason: 'Signature does not match the commit' });
    } else if (Date.parse(commit.author?.date) - Date.parse(commit.committer?.date) > 864e5) {
      flags.push({ sha, reason: 'Authored more than a day after it was committed' });
    }
  }
  return flags;
}

/**
 * @param approved the SHAs of commits that a person other than their author approved, from findApproved()
 * @param checked  the SHAs of the commits for which that was looked up
 */
export function scoreHistory(commits, classified, { approved, checked }) {
  const rows = commits.map((c, i) => ({ c, ...classified[i] })).filter((r) => r.kind !== 'merge' && r.kind !== 'automation');
  const known = rows.filter((r) => r.kind !== 'unknown');
  const withAi = known.filter((r) => r.kind !== 'human');
  const flags = integrityFlags(commits);
  const flagged = new Set(flags.map((f) => f.sha));
  const count = (test) => rows.filter(test).length;
  const n = rows.length;
  const looked = count((r) => checked.has(r.sha));

  const signal = (id, label, weight, part, whole, noun) =>
    ({ id, label, weight, value: ratio(part, whole), detail: whole ? `${part} of ${whole} ${noun}` : `No ${noun}` });

  const signals = [
    signal('attribution', 'Attributable authorship', 30, known.length, n, 'commits'),
    signal('accountability', 'Accountable human on AI work', 25, withAi.filter((r) => r.accountable).length, withAi.length, 'AI commits'),
    signal('review', 'Approved by another person', 25, count((r) => approved.has(r.sha)), looked, 'commits checked'),
    signal('signatures', 'Verified signatures', 10, count((r) => r.c.commit.verification?.verified), n, 'commits'),
    signal('integrity', 'Consistent records', 10, count((r) => !flagged.has(r.sha)), n, 'commits')
  ];

  const attributed = ratio(known.length, n) ?? 0;
  const confidence = n >= 50 && attributed >= 0.8 ? 'High' : n >= 10 && attributed >= 0.5 ? 'Medium' : 'Low';

  // Abstain rather than guess when most of the history cannot be attributed.
  if (!n || attributed < 0.2) return { score: null, status: 'Not enough evidence', confidence, signals, flags };

  const applicable = signals.filter((s) => s.value !== null);
  const weight = applicable.reduce((sum, s) => sum + s.weight, 0);
  const score = Math.round((applicable.reduce((sum, s) => sum + s.weight * s.value, 0) / weight) * 100) / 10;
  let status = score >= CERTIFIED ? 'Certified' : score >= NEEDS_REVIEW ? 'Needs review' : 'Draft';
  if (status === 'Certified' && confidence === 'Low') status = 'Needs review';
  return { score, status, confidence, signals, flags };
}
