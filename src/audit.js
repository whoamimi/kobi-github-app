import { createHash } from 'node:crypto';
import { classifyCommit, humanShare, isAi } from './attribution.js';
import { runBenchmarks } from './benchmarks.js';
import { agentMayEdit, ConfigError, CONFIG_PATH, EVALS_PATH, matchesAny, parseConfig } from './config.js';
import { scoreHistory, viaPullRequest } from './score.js';

const DOCUMENTS = ['**/*.md', '**/*.mdx', '**/*.rst', '**/*.tex', '**/*.ipynb', '**/*.txt'];
const GENERATED = /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|Cargo\.lock|poetry\.lock|uv\.lock|Gemfile\.lock|composer\.lock|go\.sum|node_modules\/.*|vendor\/.*|dist\/.*)$/;

// Anonymous calls share 60 requests an hour, so they get a smaller sample.
const LIMITS = { token: { pages: 3, details: 100, pulls: 50 }, anonymous: { pages: 1, details: 10, pulls: 0 } };

export class NotFound extends Error {}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

async function readFile(gh, base, path, ref, token) {
  try {
    return await gh.request(`${base}/contents/${path}?ref=${encodeURIComponent(ref)}`, { token, raw: true });
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

export async function readConfig(gh, base, ref, token) {
  const text = await readFile(gh, base, CONFIG_PATH, ref, token);
  try {
    return { config: parseConfig(text), configError: null };
  } catch (e) {
    if (!(e instanceof ConfigError)) throw e;
    return { config: parseConfig(null), configError: e.message };
  }
}

async function commitFiles(gh, base, classified, limit, token) {
  const sample = classified.filter((c) => c.kind !== 'merge' && c.kind !== 'automation').slice(0, limit);
  return mapLimit(sample, 8, async (c) => {
    const { files = [] } = await gh.request(`${base}/commits/${c.sha}`, { token });
    return { ...c, files };
  });
}

async function pullCommits(gh, base, number, token) {
  const commits = [];
  for (let page = 1; page <= 3; page++) {
    const batch = await gh.request(`${base}/pulls/${number}/commits?per_page=100&page=${page}`, { token });
    commits.push(...batch);
    if (batch.length < 100) break;
  }
  return commits;
}

/**
 * Commits that arrived through a pull request, including rebase merges. GitHub records only the last commit of
 * a rebase merge (as `merge_commit_sha`, which API versions from 2026-03-10 drop), so the ones before it are matched against the commits listed on the pull request.
 */
async function findReviewed(gh, base, branch, commits, classified, limits, token) {
  const reviewed = viaPullRequest(commits);
  const pending = (sha) => bySha.has(sha) && !reviewed.has(sha);
  const bySha = new Map(commits.filter((_, i) => !['merge', 'automation'].includes(classified[i].kind)).map((c) => [c.sha, c]));
  if (![...bySha.keys()].some(pending)) return reviewed;

  const oldest = Math.min(...commits.map((c) => Date.parse(c.commit.committer.date)));
  const merged = [];
  for (let page = 1; page <= limits.pages; page++) {
    const batch = await gh.request(`${base}/pulls?state=closed&base=${encodeURIComponent(branch)}&sort=updated&direction=desc&per_page=100&page=${page}`, { token });
    merged.push(...batch.filter((p) => p.merged_at && bySha.has(p.merge_commit_sha)));
    if (batch.length < 100 || Date.parse(batch.at(-1).updated_at) < oldest) break;
  }
  for (const p of merged) reviewed.add(p.merge_commit_sha);

  const parent = (c) => c.parents[0]?.sha;
  const unclear = merged.filter((p) => pending(parent(bySha.get(p.merge_commit_sha)))).slice(0, limits.pulls);
  await mapLimit(unclear, 8, async (p) => {
    const same = (a, b) => a.commit.message === b.commit.message && a.commit.author?.date === b.commit.author?.date;
    let c = bySha.get(p.merge_commit_sha);
    for (const original of (await pullCommits(gh, base, p.number, token)).filter((o) => o.parents.length < 2).reverse()) {
      if (!c || !same(c, original)) break; // a squash merge stops at its first commit
      reviewed.add(c.sha);
      c = bySha.get(parent(c));
    }
  });
  return reviewed;
}

/** Counts AI-involved commits that touched a path the policy does not allow. */
export function checkBoundaries(details, agents) {
  const edits = details.filter((d) => isAi(d.kind));
  const violations = edits.map((d) => ({
    sha: d.sha,
    tool: d.tool,
    // A rename also removes the old path, so both ends are checked.
    paths: [...new Set(d.files.flatMap((f) => [f.filename, f.previous_filename]).filter((p) => p && !agentMayEdit(p, agents)))]
  })).filter((v) => v.paths.length);
  return { edits: edits.length, violations };
}

export function tally(classified) {
  const counts = { human: 0, assisted: 0, ai: 0, unknown: 0, automation: 0, merge: 0 };
  for (const { kind } of classified) counts[kind]++;
  return counts;
}

function lineTotals(details) {
  const lines = { human: 0, assisted: 0, ai: 0, unknown: 0 };
  for (const d of details) {
    for (const f of d.files) if (!GENERATED.test(f.filename)) lines[d.kind] += f.changes ?? 0;
  }
  return lines;
}

function fileHistories(details, globs) {
  const files = new Map();
  for (const d of [...details].reverse()) { // oldest to newest
    for (const f of d.files) {
      if (GENERATED.test(f.filename)) continue;
      if (f.previous_filename && files.has(f.previous_filename)) {
        files.set(f.filename, files.get(f.previous_filename));
        files.delete(f.previous_filename);
      }
      if (f.status === 'removed') { files.delete(f.filename); continue; }
      if (!files.has(f.filename)) files.set(f.filename, []);
      files.get(f.filename).push(d.kind);
    }
  }
  const all = [...files].map(([path, ticks]) => {
    const counts = tally(ticks.map((kind) => ({ kind })));
    return { path, commits: ticks.length, ticks: ticks.slice(-20), humanShare: humanShare(counts) };
  });
  const documents = all.filter((f) => matchesAny(f.path, globs ?? DOCUMENTS));
  return (documents.length || globs ? documents : all).sort((a, b) => b.commits - a.commits || a.path.localeCompare(b.path)).slice(0, 12);
}

/** The latest commits on a branch, or up to a commit. */
export async function listCommits(gh, base, from, token) {
  const { pages } = token ? LIMITS.token : LIMITS.anonymous;
  const commits = [];
  let truncated = false;
  try {
    for (let page = 1, ref = from; page <= pages; page++) {
      const batch = await gh.request(`${base}/commits?sha=${encodeURIComponent(ref)}&per_page=100&page=${page}`, { token });
      commits.push(...batch);
      ref = commits[0]?.sha ?? ref; // pin to one snapshot while paging
      truncated = batch.length === 100;
      if (!truncated) break;
    }
  } catch (e) {
    if (e.status !== 409) throw e; // 409: the repository has no commits yet
  }
  return { commits, truncated };
}

/**
 * Audits a repository's default branch.
 * With `publicOnly`, a private repository is reported as missing unless it opted in.
 */
export async function auditRepo(gh, { owner, repo, token, publicOnly = true, now = new Date() }) {
  const limits = token ? LIMITS.token : LIMITS.anonymous;
  let meta;
  try {
    meta = await gh.request(`/repos/${owner}/${repo}`, { token });
  } catch (e) {
    if (e.status === 404 || e.status === 451) throw new NotFound();
    throw e;
  }
  const base = `/repos/${meta.full_name}`;
  const branch = meta.default_branch;

  let cfg;
  if (publicOnly && meta.private) {
    cfg = await readConfig(gh, base, branch, token);
    if (!cfg.config.publicBadge) throw new NotFound();
  }

  const { commits, truncated } = await listCommits(gh, base, branch, token);
  const head = commits[0]?.sha ?? null;
  const classified = commits.map(classifyCommit);
  let evals = null;
  if (head) {
    // Read policy and cases at the audited commit, even when consent was read from the branch.
    [cfg, evals] = await Promise.all([readConfig(gh, base, head, token), readFile(gh, base, EVALS_PATH, head, token)]);
    if (publicOnly && meta.private && !cfg.config.publicBadge) throw new NotFound();
  }
  const { config, configError } = cfg ?? { config: parseConfig(null), configError: null };
  const [details, reviewed] = await Promise.all([
    commitFiles(gh, base, classified, limits.details, token),
    findReviewed(gh, base, branch, commits, classified, limits, token)
  ]);

  const counts = tally(classified);
  const lines = lineTotals(details);
  const boundary = config.agents ? checkBoundaries(details, config.agents) : null;
  const benchmarks = runBenchmarks(evals, boundary && { edits: boundary.edits, violations: boundary.violations.length });
  const tools = Object.create(null); // keys come from commit messages
  for (const c of classified) if (c.tool) tools[c.tool] = (tools[c.tool] ?? 0) + 1;

  const evidence = JSON.stringify([meta.full_name, classified.map((c) => [c.sha, c.kind, c.tool])]);
  const hash = createHash('sha256').update(evidence).digest('hex');
  const headDate = commits[0]?.commit.committer.date.slice(0, 10) ?? '0000-00-00';

  return {
    repo: { fullName: meta.full_name, url: meta.html_url, branch, head },
    issuedAt: now.toISOString(),
    certificate: `KOBI-${headDate.slice(0, 4)}-${headDate.slice(5).replace('-', '')}-${hash.slice(0, 4).toUpperCase()}`,
    hash,
    window: { commits: commits.length, truncated, sampled: details.length },
    counts,
    humanShare: humanShare(counts),
    lines,
    lineHumanShare: humanShare(lines),
    tools,
    ...scoreHistory(commits, classified, reviewed),
    files: fileHistories(details, config.documents),
    boundary,
    benchmarks,
    configError
  };
}

/** Audits the commits of one pull request against the policy on its base branch. */
export async function auditPull(gh, { fullName, number, baseRef, token }) {
  const base = `/repos/${fullName}`;
  // From the base, never the head: a pull request must not loosen its own limits. Read at the
  // branch's tip, because the base commit GitHub records can predate a tightened policy.
  const { config, configError } = await readConfig(gh, base, `refs/heads/${baseRef}`, token);
  const commits = await pullCommits(gh, base, number, token);
  const classified = commits.map(classifyCommit);
  const aiCommits = classified.filter((c) => isAi(c.kind));
  const counts = tally(classified);
  let boundary = null;
  if (config.agents) {
    const details = await commitFiles(gh, base, aiCommits, LIMITS.token.details, token);
    // GitHub lists at most 250 commits per pull request and 300 files per commit page.
    const complete = commits.length < 250 && details.length === aiCommits.length && details.every((d) => d.files.length < 300);
    boundary = { ...checkBoundaries(details, config.agents), complete };
  }
  return { counts, humanShare: humanShare(counts), classified, boundary, configError };
}
