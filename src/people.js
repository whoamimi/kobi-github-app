// Questions about people that the commits themselves cannot answer: whether a named co-author exists, and whether
// anyone other than the author approved a change. Both come from GitHub, because a commit message can say anything.
import { classifyCommit, coAuthors, matchAgent } from './attribution.js';

const NOREPLY = /^(?:(\d+)\+)?([a-z\d][a-z\d-]*)@users\.noreply\.github\.com$/i;
// Anyone with an account can approve a pull request in a public repository, so an approval counts only from someone
// who has a role in it or has contributed to it before.
const INVOLVED = new Set(['OWNER', 'MEMBER', 'COLLABORATOR', 'CONTRIBUTOR']);

/** Every page of a list, up to `most` pages. */
export async function readPages(gh, path, most, token) {
  const items = [];
  for (let page = 1; page <= most; page++) {
    const batch = await gh.request(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`, { token });
    items.push(...batch);
    if (batch.length < 100) break;
  }
  return items;
}

export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i]); }
  }));
  return out;
}

/**
 * The email addresses, in lower case, that GitHub links to a person's account. An address is known from a commit that
 * its owner made, and otherwise, if it is one of GitHub's no-reply addresses, from the account it names.
 */
export async function findPeople(gh, commits, token) {
  const people = new Set();
  for (const { author, commit } of commits) {
    if (author?.type === 'User' && commit.author?.email && !matchAgent({ ...commit.author, login: author.login })) people.add(commit.author.email.toLowerCase());
  }
  const named = commits.filter((c) => classifyCommit(c).kind === 'ai').flatMap((c) => coAuthors(c.commit.message)).map((t) => t.email.toLowerCase());
  const accounts = [...new Set(named)].filter((email) => !people.has(email) && NOREPLY.test(email)).slice(0, token ? 20 : 5);
  await mapLimit(accounts, 8, async (email) => {
    const [, id, login] = email.match(NOREPLY);
    try {
      const user = await gh.request(`/users/${login}`, { token });
      if (user.type === 'User' && !matchAgent({ login }) && (!id || String(user.id) === id)) people.add(email);
    } catch (e) {
      if (e.status !== 404) throw e; // 404: nobody has this name
    }
  });
  return people;
}

/** The commits that can be reached from `starts` without passing `stop`. */
function reach(bySha, starts, stop = new Set()) {
  const seen = new Set();
  const stack = [...starts];
  while (stack.length) {
    const sha = stack.pop();
    if (seen.has(sha) || stop.has(sha) || !bySha.has(sha)) continue;
    seen.add(sha);
    stack.push(...bySha.get(sha).parents.map((p) => p.sha));
  }
  return seen;
}

/** The people whose last word on a pull request, before it was merged, was to approve it. */
async function approvers(gh, base, pull, token) {
  const last = new Map();
  for (const r of await readPages(gh, `${base}/pulls/${pull.number}/reviews`, 3, token)) { // oldest first
    if (r.user && r.submitted_at <= pull.merged_at && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(r.state)) last.set(r.user.login, r);
  }
  return [...last.values()].filter((r) => r.state === 'APPROVED' && INVOLVED.has(r.author_association) && r.user.type === 'User' && !matchAgent({ login: r.user.login }))
    .map((r) => r.user.login).filter((login) => login !== pull.user?.login);
}

/**
 * Those of the commits `checked` that arrived through a pull request which a person other than their author approved.
 * The pull request is found by the commit that GitHub says it was merged as, never by a number in a commit message.
 * GitHub names only the last commit of a rebase merge (as `merge_commit_sha`, which API versions from 2026-03-10
 * drop), so the ones before it are matched against the commits listed on the pull request.
 * @param commits the history that `checked` is part of, newest first
 */
export async function findApproved(gh, base, branch, commits, checked, limits, token) {
  const approved = new Set();
  if (!checked.length) return approved;
  const bySha = new Map(commits.map((c) => [c.sha, c]));
  const wanted = new Set(checked.map((c) => c.sha));
  const oldest = Math.min(...[...wanted].map((sha) => Date.parse(bySha.get(sha).commit.committer.date)));

  const merged = [];
  for (let page = 1; page <= limits.pages; page++) {
    const batch = await gh.request(`${base}/pulls?state=closed&base=${encodeURIComponent(branch)}&sort=updated&direction=desc&per_page=100&page=${page}`, { token });
    merged.push(...batch.filter((p) => p.merged_at && bySha.has(p.merge_commit_sha)));
    if (batch.length < 100 || Date.parse(batch.at(-1).updated_at) < oldest) break;
  }

  const claimed = new Set();
  const candidates = [];
  for (const pull of merged) {
    const tip = bySha.get(pull.merge_commit_sha);
    const [main, ...others] = tip.parents.map((p) => p.sha);
    const shas = (others.length ? [...reach(bySha, others, reach(bySha, [main]))] : [tip.sha]).filter((sha) => wanted.has(sha));
    for (const sha of shas) claimed.add(sha);
    if (shas.length) candidates.push({ pull, tip, shas, single: !others.length });
  }

  let traces = limits.pulls;
  await mapLimit(candidates, 8, async ({ pull, tip, shas, single }) => {
    const people = await approvers(gh, base, pull, token);
    const approve = (sha) => { if (wanted.has(sha) && people.some((login) => login !== bySha.get(sha).author?.login)) approved.add(sha); };
    if (!people.length) return;
    shas.forEach(approve);

    const before = (c) => bySha.get(c.parents[0]?.sha);
    const previous = before(tip)?.sha;
    if (!single || !wanted.has(previous) || claimed.has(previous) || traces-- <= 0) return;
    const same = (a, b) => a.commit.message === b.commit.message && a.commit.author?.date === b.commit.author?.date;
    let c = tip;
    const originals = await readPages(gh, `${base}/pulls/${pull.number}/commits`, 3, token);
    for (const original of originals.filter((o) => o.parents.length < 2).reverse()) {
      if (!c || !same(c, original)) break; // a squash merge stops at its first commit
      approve(c.sha);
      c = before(c);
    }
  });
  return approved;
}
