# Kobi

Kobi is a GitHub App that scores the human and AI contribution history of a repository and publishes the result as an embeddable badge. It is built for agentic safety, research integrity and knowledge work.

- **Without installing anything:** paste a public repository URL to get a certificate page and badges.
- **With the app installed:** Kobi also posts a check on every push and pull request, and fails the check when an AI commit edits files outside its permitted boundary.

## Run it

Requires Node 22 or later. Running Kobi needs no dependencies; the tests also cover the Vercel entry point, which uses `@vercel/functions`.

```bash
cp .env.example .env
npm start
```

Open http://localhost:3000. Without a `GITHUB_TOKEN`, GitHub allows 60 requests an hour, which covers about four audits; set one for real use.

```bash
npm ci
npm test
```

## Deploy

Kobi is set up for Vercel: import the repository and deploy, with no build settings to change. Pushes to `main` go to production, and a changed version in `package.json` is [released](#releases). Add these environment variables to the project, then redeploy:

- `PUBLIC_URL`: the production address
- `GITHUB_TOKEN`: see `.env.example`
- `SUPPORT_EMAIL`: shown on `/support` and `/privacy`

A `Dockerfile` is included for hosting it elsewhere.

## GitHub App

The published app is [Databy Kobi](https://github.com/apps/databy-kobi). Its settings and Marketplace copy are in [marketplace/listing.md](marketplace/listing.md).

### Register your own copy

Once Kobi has a public HTTPS address, run this on your own machine:

```bash
npm run register -- https://kobi.your-domain.com
```

Add an organisation name as a second argument to register it there. The script opens GitHub's manifest flow with the right settings and saves the credentials to `.env`. Add those values to the Vercel project's environment variables and redeploy.

| Permission | Access | Why |
|---|---|---|
| Contents, Metadata | Read | Commit history and `.kobi/` files |
| Pull requests | Read | Commits in a pull request |
| Checks | Write | Posting results |

Events: `push`, `pull_request`, `repository`, `check_run`. GitHub also sends `installation` and `installation_repositories` to every app.

When the app is installed, or repositories are added to it, up to five of them get a provenance check on their latest commit. The rest get theirs on the next push. When repositories are removed, their cached reports are dropped.

## GitHub Action

[action.yml](action.yml) writes badges into a README, and can require a minimum score. It runs in the user's own workflow, because the app cannot change files. The website explains it at `/guides/github`.

```yaml
- uses: actions/checkout@v7
- uses: whoamimi/kobi-github-app@v0
  with:
    badges: full, citations
```

## Releases

To release, raise the version with `npm version minor --no-git-tag-version` and merge into `main`. The [Release workflow](.github/workflows/release.yml) then runs the tests, creates the release and moves the tag `v0`, which workflows using the Action follow. Merges that keep the version release nothing. The app needs no release: every installation uses what is deployed.

Actions are pinned to commit IDs, and Dependabot proposes updates each week.

## Signed certificates

Kobi can have each push to a public repository's default branch signed by [Kobi Core](https://github.com/whoamimi/kobi). The `Kobi / provenance` check then links to the certificate. Set two environment variables and redeploy:

- `KOBI_CORE_URL`: the HTTPS address of your Kobi Core server
- `KOBI_API_KEY`: a key made there with `kobi api-key create github-app --scope issue`

Without them, nothing changes. When Kobi Core cannot be reached, the check completes without the link. Certificates are public and permanent, so private repositories are left out, and the privacy page says what is kept once this is on.

## Badges

```markdown
[![Kobi certificate](https://YOUR-KOBI/badge/OWNER/REPO.svg)](https://YOUR-KOBI/c/OWNER/REPO)
```

| Address | Result |
|---|---|
| `/badge/OWNER/REPO.svg` | Score and human share. Options: `?show=score`, `?show=human`, `?theme=dark` |
| `/badge/OWNER/REPO.svg?file=PATH` | Human share of one file, such as a post. The file must be listed on the certificate |
| `/badge/OWNER/REPO/BENCHMARK.svg` | One benchmark: `attribution`, `provenance`, `citations`, `authorisation`, `disclosure`, `reproducibility`, `tamper`, `uncertainty` |
| `/c/OWNER/REPO` | Certificate page |
| `/api/audit/OWNER/REPO` | The same data as JSON |
| `/api/prov/OWNER/REPO` | The commit history as PROV-JSON, for public repositories |

Every badge, with a preview and what it measures, is at `/badges`. The samples of signed certificate badges there must match what Kobi Core draws, so update `src/catalogue.js` when `kobi/badges.py` changes.

Results are cached for 10 minutes. With the app installed, a push refreshes them at once. Badge images are also cached by Vercel and by GitHub's image proxy, for up to 5 minutes each.

On Vercel, all servers share one cache, the [Runtime Cache](https://vercel.com/docs/runtime-cache). It needs no setup. If its monthly allowance runs out, each server falls back to its own memory, and results can then lag by 10 minutes after a push.

## Provenance model

`/api/prov` follows the W3C's [PROV-DM](https://www.w3.org/TR/prov-dm/). A commit is an entity, making it is an activity, and people and AI tools are agents. The history is a bundle, whose own provenance says that Kobi made it. `/services` lists the full mapping, and `src/prov.js` makes it.

Kobi Core exports signed certificates and its registry's log in the same model, at `/v1/certificates/ID/prov` and `/v1/registry/prov`.

## How commits are attributed

| Class | Evidence |
|---|---|
| Human | Linked GitHub account and no AI marker |
| AI-assisted | Human author, with an AI `Co-authored-by`, `Assisted-by` or `Generated-by` trailer, or a "Generated with" footer. An `Assisted-by` or `Generated-by` trailer with a person's email address does not count. Counts half to each side |
| AI agent | Authored by a known agent account, such as Claude, Copilot, Codex, Cursor, Devin, OpenCode, Windsurf, Amazon Q or Kiro, or by a bot account whose commit names one |
| Unattributed | Author email not linked to an account. Kobi abstains |

Merge commits and automation such as Dependabot are left out of the split. Kobi reads the latest 300 commits, and line and file figures come from the latest 100 of those (100 and 10 without a token).

## The score

The score (0 to 10) rates how traceable a history is, **not how human it is**. Penalising AI use would reward hiding it.

| Signal | Weight |
|---|---|
| Attributable authorship | 30 |
| Accountable human on AI work | 25 |
| Merged through pull requests | 25 |
| Verified signatures | 10 |
| Consistent records | 10 |

A signal that does not apply is dropped and the rest are reweighted. 7 and above is *Certified*, 5 and above is *Needs review*, and lower is *Draft*. Short or poorly attributed histories are never certified, and get no score when under 20% of commits can be attributed.

## Benchmarks

Seven of the eight benchmarks need labelled ground truth that git history cannot supply. Add cases to `.kobi/evals.json` ([example](examples/evals.json)) and Kobi computes the metric. It does not accept ready-made scores, marks these badges *self-reported*, and shows *Not evaluated* when there are no cases.

| Benchmark | Case fields | Metric |
|---|---|---|
| `contributionAttribution` | `expected`, `predicted` | Macro F1 |
| `provenancePreservation` | `attributed`, `retained` | Retention rate |
| `citationIntegrity` | `cited`, `supported`, `required` | Precision, recall |
| `agentAuthorisation` | `edits`, `violations` | Violation rate |
| `disclosureAccuracy` | `aiInvolved`, `disclosed` | F1 |
| `researchReproducibility` | `reproduced` | Success rate |
| `tamperAwareness` | `tampered`, `flagged` | Detection rate |
| `epistemicUncertainty` | `probability`, `correct`, optional `abstained` | Brier score, selective accuracy |

Agent authorisation is measured from real commits instead when the repository declares a boundary.

## Repository settings

Optional, in `.kobi/config.json` ([example](examples/config.json)):

- `agents.allow`, `agents.deny`: globs for the files AI commits may edit. Once either is set, agents can never edit `.kobi/config.json` or `.kobi/evals.json`. Pull requests are judged by the current policy on their base branch, so re-run the check after changing it.
- `documents`: globs for the files listed on the certificate. Defaults to common document formats.
- `publicBadge`: set to `true` to publish the certificate of a **private** repository. Until then it is reported as not found, and results appear only in GitHub checks.

## Limits

- Kobi reads declared evidence. Undisclosed AI use looks human, and commit authors and trailers can be forged, so the boundary check supports review and does not replace branch protection.
- Where a boundary is declared, a pull request too large to check in full fails: over 100 AI commits, 250 commits in total, or 300 files in one AI commit.
- Changes made inside a merge commit are not checked against the boundary.
- Commits from rebase-merged pull requests are matched by message and author date, for up to 50 pull requests. Without a token, only the last commit of each one counts.

## Licence

All rights reserved. The code is public to read, not to copy, reuse or host; see [LICENSE](LICENSE). The setup instructions above are for the owner and anyone with written permission. Using the hosted app and displaying its badges is welcome.
