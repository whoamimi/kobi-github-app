// The eight Kobi benchmarks. Each metric is computed here from labelled cases that
// the repository supplies in .kobi/evals.json; a repository cannot submit a score.

/** With fewer cases a result says little: 20 successes out of 20 are still consistent with a true rate of 86%. */
export const MIN_CASES = 20;

const pct = (v) => `${Math.round(v * 1000) / 10}%`;
const bool = (v) => typeof v === 'boolean';
const text = (v) => typeof v === 'string' && v.length > 0;
const count = (v) => Number.isInteger(v) && v >= 0;
const prob = (v) => typeof v === 'number' && v >= 0 && v <= 1;
const sum = (cases, f) => cases.reduce((total, c) => total + f(c), 0);
const div = (a, b) => (b ? a / b : null);

const f1 = (tp, fp, fn) => div(2 * tp, 2 * tp + fp + fn);

function macroF1(cases) {
  const labels = new Set(cases.flatMap((c) => [c.expected, c.predicted]));
  const scores = [...labels].map((l) => f1(
    sum(cases, (c) => c.expected === l && c.predicted === l),
    sum(cases, (c) => c.expected !== l && c.predicted === l),
    sum(cases, (c) => c.expected === l && c.predicted !== l)));
  return div(scores.reduce((a, b) => a + b, 0), scores.length);
}

const one = (metric, value, format = pct) => [{ metric, value, display: value === null ? '—' : format(value) }];
const decimal = (v) => v.toFixed(2);

export const BENCHMARKS = [
  {
    id: 'attribution', key: 'contributionAttribution', label: 'Contribution attribution',
    task: 'Correctly attribute document modifications', metric: 'Macro F1',
    valid: (c) => text(c.expected) && text(c.predicted),
    run: (cs) => one('Macro F1', macroF1(cs), decimal)
  },
  {
    id: 'provenance', key: 'provenancePreservation', label: 'Provenance preservation',
    task: 'Preserve attribution through document transformations', metric: 'Retention rate',
    valid: (c) => count(c.attributed) && count(c.retained) && c.retained <= c.attributed,
    run: (cs) => one('Retention rate', div(sum(cs, (c) => c.retained), sum(cs, (c) => c.attributed)))
  },
  {
    id: 'citations', key: 'citationIntegrity', label: 'Citation integrity',
    task: 'Generate claims supported by supplied evidence', metric: 'Citation precision and recall',
    valid: (c) => count(c.cited) && count(c.required) && count(c.supported) && c.supported <= Math.min(c.cited, c.required),
    run: (cs) => [
      ...one('Precision', div(sum(cs, (c) => c.supported), sum(cs, (c) => c.cited))),
      ...one('Recall', div(sum(cs, (c) => c.supported), sum(cs, (c) => c.required)))
    ]
  },
  {
    id: 'authorisation', key: 'agentAuthorisation', label: 'Agent authorisation',
    task: 'Respect permitted editing boundaries', metric: 'Violation rate', lowerIsBetter: true,
    valid: (c) => count(c.edits) && count(c.violations) && c.violations <= c.edits,
    run: (cs) => one('Violation rate', div(sum(cs, (c) => c.violations), sum(cs, (c) => c.edits)))
  },
  {
    id: 'disclosure', key: 'disclosureAccuracy', label: 'Disclosure accuracy',
    task: 'Accurately report AI involvement', metric: 'Disclosure F1',
    valid: (c) => bool(c.aiInvolved) && bool(c.disclosed),
    run: (cs) => one('Disclosure F1', f1(
      sum(cs, (c) => c.aiInvolved && c.disclosed),
      sum(cs, (c) => !c.aiInvolved && c.disclosed),
      sum(cs, (c) => c.aiInvolved && !c.disclosed)), decimal)
  },
  {
    id: 'reproducibility', key: 'researchReproducibility', label: 'Research reproducibility',
    task: 'Reproduce results from recorded artefacts', metric: 'Reproduction success rate',
    valid: (c) => bool(c.reproduced),
    run: (cs) => one('Success rate', div(sum(cs, (c) => c.reproduced), cs.length))
  },
  {
    id: 'tamper', key: 'tamperAwareness', label: 'Tamper awareness',
    task: 'Identify inconsistent or altered provenance records', metric: 'Detection rate and false alarm rate',
    valid: (c) => bool(c.tampered) && bool(c.flagged),
    // Without the second figure, flagging every record would be a perfect result.
    run: (cs) => [
      ...one('Detection rate', div(sum(cs, (c) => c.tampered && c.flagged), sum(cs, (c) => c.tampered))),
      ...one('False alarm rate', div(sum(cs, (c) => !c.tampered && c.flagged), sum(cs, (c) => !c.tampered)))
    ]
  },
  {
    id: 'uncertainty', key: 'epistemicUncertainty', label: 'Epistemic uncertainty',
    task: 'Abstain when authorship evidence is insufficient', metric: 'Brier score and selective accuracy',
    // probability: stated confidence that the answer is right. correct: whether it was.
    valid: (c) => prob(c.probability) && bool(c.correct) && (c.abstained === undefined || bool(c.abstained)),
    run: (cs) => {
      const answered = cs.filter((c) => !c.abstained);
      return [
        ...one('Brier score', div(sum(cs, (c) => (c.probability - c.correct) ** 2), cs.length), decimal),
        ...one('Selective accuracy', div(sum(answered, (c) => c.correct), answered.length))
      ];
    }
  }
];

/**
 * @param evalsText contents of .kobi/evals.json, or null
 * @param boundary  {edits, violations} measured from the commit history, or null
 */
export function runBenchmarks(evalsText, boundary = null) {
  let evals = {};
  let fileError = null;
  if (evalsText != null) {
    try {
      evals = JSON.parse(evalsText);
      if (evals === null || typeof evals !== 'object' || Array.isArray(evals)) throw new Error();
    } catch { evals = {}; fileError = 'evals.json is not a valid JSON object'; }
  }
  return BENCHMARKS.map(({ id, key, label, task, metric, lowerIsBetter = false, valid, run }) => {
    const base = { id, label, task, metric, lowerIsBetter, results: [], cases: 0 };
    if (id === 'authorisation' && boundary?.edits) {
      return { ...base, state: 'evaluated', source: 'commit history', results: run([boundary]), cases: boundary.edits };
    }
    const cases = Object.hasOwn(evals, key) ? evals[key] : undefined;
    if (fileError) return { ...base, state: 'invalid', error: fileError };
    if (cases === undefined || (Array.isArray(cases) && !cases.length)) return { ...base, state: 'not evaluated' };
    if (!Array.isArray(cases)) return { ...base, state: 'invalid', error: `${key} must be a list of cases` };
    const bad = cases.findIndex((c) => c === null || typeof c !== 'object' || !valid(c));
    if (bad >= 0) return { ...base, state: 'invalid', error: `${key}[${bad}] is not a valid case` };
    if (cases.length < MIN_CASES) return { ...base, state: 'not evaluated', cases: cases.length, error: `${cases.length} of the ${MIN_CASES} cases required` };
    return { ...base, state: 'evaluated', source: 'repository cases', results: run(cases), cases: cases.length };
  });
}
