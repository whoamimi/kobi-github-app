# Kobi

Kobi is a GitHub App that evaluates the human and AI contribution history of a repository and publishes the result as an embeddable badge. Its fields of application are agentic safety, research integrity and knowledge work.

- **Without installation:** the address of a public repository is sufficient to obtain a certificate page and badges.
- **With the app installed:** Kobi also adds a check to each push and pull request. The check on a pull request fails if an AI commit modifies files outside its permitted boundary.

## Local operation

Kobi requires Node 22 or later. It has no runtime dependencies outside Vercel. The tests also cover the Vercel entry point, which uses `@vercel/functions`.

```bash
cp .env.example .env
npm start
```

The website is then available at http://localhost:3000. Without a `GITHUB_TOKEN`, GitHub permits 60 requests per hour, which is sufficient for approximately four audits. A token should be set for regular use.

The following commands run the tests:

```bash
npm ci
npm test
```

## Deployment

Kobi is configured for deployment on Vercel. Import the repository and deploy it; no build settings need to be changed. Pushes to `main` are deployed to production, and a changed version in `package.json` is [released](#releases). The following environment variables shall be added to the project, followed by a redeployment:

- `PUBLIC_URL`: the production address
- `GITHUB_TOKEN`: as described in `.env.example`
- `SUPPORT_EMAIL`: the address displayed on `/support` and `/privacy`

The `Dockerfile` supports deployment on other platforms.

## GitHub App

The published app is [Databy Kobi](https://github.com/apps/databy-kobi). Its settings and Marketplace text are specified in [marketplace/listing.md](marketplace/listing.md).

### Registration of a separate app

Once the deployment has a public HTTPS address, run the following command on a local machine:

```bash
npm run register -- https://kobi.your-domain.com
```

To register the app for an organisation, supply its name as a second argument. The script opens the GitHub manifest flow with the required settings and saves the credentials to `.env`. These values shall be added to the environment variables of the Vercel project, followed by a redeployment.

| Permission | Access | Purpose |
|---|---|---|
| Contents, Metadata | Read | Commit history and `.kobi/` files |
| Pull requests | Read | Commits and approvals of a pull request |
| Checks | Write | Publication of results |

The app subscribes to the events `push`, `pull_request`, `repository` and `check_run`. GitHub also sends `installation` and `installation_repositories` to every app.

When the app is installed or repositories are added to it, up to five of them receive a provenance check on their latest commit. Each remaining repository receives the check upon the next push. When a repository is removed, its cached report is deleted.

## GitHub Action

[action.yml](action.yml) writes badges into a README file and optionally enforces a minimum score. It runs in a workflow of the repository concerned, because the app cannot modify files. It is documented on the website at `/guides/github`.

```yaml
- uses: actions/checkout@v7
- uses: whoamimi/kobi-github-app@v0
  with:
    badges: full, citations
```

## Releases

To create a release, increase the version with `npm version minor --no-git-tag-version` and merge the change into `main`. The [Release workflow](.github/workflows/release.yml) then runs the tests, creates the release and moves the tag `v0`, to which workflows that use the Action refer. A merge that does not change the version creates no release. The app does not require a release, because every installation uses the deployed version.

Actions are pinned to commit identifiers. Dependabot proposes updates weekly.

## Signed certificates

Kobi can obtain a signed certificate from [Kobi Core](https://github.com/whoamimi/kobi) for each push to the default branch of a public repository. The `Kobi / provenance` check then links to the certificate. This function requires two environment variables and a redeployment:

- `KOBI_CORE_URL`: the HTTPS address of the Kobi Core server
- `KOBI_API_KEY`: a key created on that server with `kobi api-key create github-app --scope issue`

If the variables are absent, no signed certificates are requested. If Kobi Core cannot be reached, the check completes without the link. Certificates are public and permanent. Private repositories are therefore excluded, and the privacy page states which data is kept when this function is enabled.

## Badges

```markdown
[![Kobi certificate](https://YOUR-KOBI/badge/OWNER/REPO.svg)](https://YOUR-KOBI/c/OWNER/REPO)
```

| Address | Result |
|---|---|
| `/badge/OWNER/REPO.svg` | Score and human share. Parameters: `?show=score`, `?show=human`, `?theme=dark`, `?scale=1.5` |
| `/badge/OWNER/REPO.svg?file=PATH` | Human share of one file, such as a post. The file shall be listed on the certificate |
| `/badge/OWNER/REPO/BENCHMARK.svg` | One benchmark: `attribution`, `provenance`, `citations`, `authorisation`, `disclosure`, `reproducibility`, `tamper`, `uncertainty` |
| `/c/OWNER/REPO` | Certificate page |
| `/api/audit/OWNER/REPO` | The content of the certificate page as JSON |
| `/api/prov/OWNER/REPO` | The commit history of a public repository as PROV-JSON |

Badges are generated as on [badgen.net](https://badgen.net): `src/badge.js` assembles a string, and computes the width of the text from tables of character widths (`src/verdana.js`). The design is that of the pill in [kobi-vitepress-plugin](https://github.com/whoamimi/kobi-vitepress-plugin), which is the model for every Kobi pill. A badge is 38 pixels high and at most 420 pixels wide. The parameter `scale` (0.5 to 3) changes this size. An address cannot change the text or the colours of a badge, because they state a result.

All badges are specified at `/badges`. The samples of signed certificate badges shall match those generated by Kobi Core. If `kobi/badges.py` changes, `src/catalogue.js` shall be updated accordingly.

Results are cached for 10 minutes. If the app is installed, a push refreshes them immediately. Badge images are additionally cached by Vercel and by the GitHub image proxy, for up to 5 minutes each.

On Vercel, all servers share the [Runtime Cache](https://vercel.com/docs/runtime-cache), which requires no configuration. If its monthly allowance is exhausted, each server uses its own memory, and results can be delayed by 10 minutes after a push.

## Provenance model

The output of `/api/prov` conforms to [PROV-DM](https://www.w3.org/TR/prov-dm/), the W3C data model for provenance. A commit is an entity, making a commit is an activity, and people and AI tools are agents. The history is a bundle whose own provenance identifies Kobi as its creator. The full mapping is specified at `/services` and implemented in `src/prov.js`.

Kobi Core exports signed certificates and its registry's log in the same model, at `/v1/certificates/ID/prov` and `/v1/registry/prov`.

## Attribution of commits

| Class | Evidence |
|---|---|
| Human | A linked GitHub account and no AI marker |
| AI-assisted | A human author and an AI `Co-authored-by`, `Assisted-by` or `Generated-by` trailer, or a "Generated with" footer. An `Assisted-by` or `Generated-by` trailer with the email address of a person is not considered. Counted as half human and half AI |
| AI agent | Authorship by a known agent account, such as Claude, Copilot, Codex, Cursor, Devin, OpenCode, Windsurf, Amazon Q or Kiro, or by a bot account whose commit names one |
| Unattributed | The author email address is not linked to an account. Kobi makes no attribution |

Merge commits and automation such as Dependabot are excluded from the shares. Kobi examines the latest 300 commits. Line and file figures are derived from the latest 100 of these. Without a token, the limits are 100 and 10.

## Traceability score

The score, from 0 to 10, expresses the traceability of a history. **It does not measure the proportion of human work.** A penalty for AI use would create an incentive to conceal it.

| Signal | Weight |
|---|---|
| Attributable authorship | 30 |
| Accountable human on AI work | 25 |
| Approved by another person | 25 |
| Verified signatures | 10 |
| Consistent records | 10 |

A signal that does not apply is excluded, and the remaining signals are reweighted. A score of 7 or higher corresponds to *Traceable*, 5 or higher to *Needs review*, and a lower score to *Draft*. Short or insufficiently attributed histories are not given the status *Traceable*. No score is issued if fewer than 20% of commits can be attributed. In data, *Traceable* is named `Certified`, because published certificates and installed plugins depend on that value.

- **Accountable human on AI work.** An AI-assisted commit requires a linked author. A commit by an agent requires a human co-author whose email address belongs to a GitHub account. The address is verified against the commits that the person has made in the history or, for a GitHub no-reply address, against the account itself.
- **Approved by another person.** The commit arrived through a pull request, and a person other than its author approved it before the merge. That person has a role in the repository or has contributed to it. Approvals by bots and by AI agents are not counted. The pull request is identified by the commit that GitHub records as its merge, and not by a number in a commit message. This signal is derived from the commits whose files are read.

The human share is stated as a range and is marked as declared. The lower figure assumes that every unattributed commit was made by AI, and the higher figure that every one was made by a person. AI use that is not declared is outside this range.

## Benchmarks

Seven of the eight benchmarks require labelled reference data that a git history does not contain. A repository supplies cases in `.kobi/evals.json` ([example](examples/evals.json)), from which Kobi computes the metric. Kobi does not accept precomputed scores. The badges are marked *self-reported*, and a benchmark with fewer than 20 cases displays *Not evaluated*. The example shows the format only.

| Benchmark | Case fields | Metric |
|---|---|---|
| `contributionAttribution` | `expected`, `predicted` | Macro F1 |
| `provenancePreservation` | `attributed`, `retained` | Retention rate |
| `citationIntegrity` | `cited`, `supported`, `required` | Precision, recall |
| `agentAuthorisation` | `edits`, `violations` | Violation rate |
| `disclosureAccuracy` | `aiInvolved`, `disclosed` | F1 |
| `researchReproducibility` | `reproduced` | Success rate |
| `tamperAwareness` | `tampered`, `flagged` | Detection rate, false alarm rate |
| `epistemicUncertainty` | `probability`, `correct`, optional `abstained` | Brier score, selective accuracy |

If the repository declares a boundary, agent authorisation is measured from commits instead.

## Repository configuration

A repository may contain the file `.kobi/config.json` ([example](examples/config.json)). All fields are optional:

- `agents.allow`, `agents.deny`: glob patterns for the files that AI commits may modify. If either field is set, agents are not permitted to modify `.kobi/config.json` or `.kobi/evals.json`. A pull request is evaluated against the current policy of its base branch. The check should be repeated after a change to the policy.
- `documents`: glob patterns for the files listed on the certificate. The default covers common document formats.
- `publicBadge`: if `true`, the certificate of a **private** repository is published. Otherwise, the repository is reported as not found, and its results appear only in GitHub checks.

## Limitations

- Kobi evaluates declared evidence. AI use that is not declared is reported as human, and commit authors and trailers can be forged. The boundary check supports review and does not replace branch protection.
- If a boundary is declared, the check fails for a pull request that is too large to be examined in full. The limits are 100 AI commits, 250 commits in total, and 300 files in one AI commit.
- Changes made within a merge commit are not checked against the boundary.
- An approval shows that a person accepted a pull request, not how closely the person read it. Commits added after an approval are included in it. Kobi cannot establish whether two accounts belong to the same person, or whether an account is operated by an AI system.
- Anyone who can push can name another person's account as co-author without consent.
- Commits from rebase-merged pull requests are matched by message and author date, for up to 50 pull requests. Without a token, only the last commit of each pull request is recognised.

## Licence

All rights reserved. The source code may be read but not copied, reused or hosted, as specified in [LICENSE](LICENSE). The deployment instructions above are intended for the owner and for parties with written permission. Use of the hosted app, display of its badges, and use of the unmodified GitHub Action in any workflow are permitted.
