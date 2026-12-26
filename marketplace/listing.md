# Databy Kobi: app settings and Marketplace listing

GitHub has no API for these fields, so the app owner enters them by hand.

## 1. App settings

Open https://github.com/settings/apps/databy-kobi

| Field | Value |
|---|---|
| GitHub App name | `Databy Kobi` |
| Homepage URL | `https://kobi-github-app.vercel.app` |
| Webhook | Active |
| Webhook URL | `https://kobi-github-app.vercel.app/webhooks/github` |
| Webhook secret | A long random value, also saved in Vercel as `GITHUB_WEBHOOK_SECRET` |
| SSL verification | Enabled |
| Logo | `logo.png` |
| Badge background colour | `#1752C9` |

Description:

> Databy Kobi shows how much of a repository was written by people and by AI, scores how traceable that history is, and publishes the result as a README badge.
>
> - **Contribution badge:** share the human and AI split, with a certificate that shows the evidence.
> - **Agent boundaries:** fail a pull request when an AI commit edits files you have not permitted.
> - **Research integrity:** publish badges for eight benchmarks, from citation integrity to reproducibility.
>
> Kobi reads declared evidence, such as commit authors and co-author trailers. It cannot detect AI use that nobody recorded.

**Permissions** (under Permissions & events, repository permissions). Request nothing else:

| Permission | Access |
|---|---|
| Checks | Read and write |
| Contents | Read-only |
| Metadata | Read-only |
| Pull requests | Read-only |

**Events:** Push, Pull request, Repository, Check run.

**Vercel variables:** `GITHUB_APP_ID`, `GITHUB_APP_SLUG` (`databy-kobi`), `GITHUB_WEBHOOK_SECRET`, `GITHUB_PRIVATE_KEY` (in the app settings, open Credentials, then Key pairs, and choose New key) and `SUPPORT_EMAIL`. Redeploy afterwards.

## 2. Marketplace listing

The app must be public. Create the draft at https://github.com/marketplace/new

| Field | Value |
|---|---|
| Listing name | `Databy Kobi` |
| Very short description | `Badges and pull request checks for human and AI contributions` |
| Customer support URL | `https://kobi-github-app.vercel.app/support` |
| Privacy policy URL | `https://kobi-github-app.vercel.app/privacy` |
| Pricing plan | Free |
| Marketplace webhook | Same URL and secret as above, content type `application/json` |
| Logo, badge colour | `logo.png`, `#1752C9` |
| Feature card | `feature-card.png`, white text |

Introductory description:

> Databy Kobi reads your git history to show what people wrote and what AI wrote, scores how traceable that record is, and publishes it as a README badge. It also checks that AI agents stay inside the files you permit.

Detailed description:

> **Show who wrote what.** Embed a badge with the human and AI split. It links to a certificate that lists the evidence behind it.
>
> **Keep agents in bounds.** Declare which files AI may edit. Kobi fails the pull request check when an AI commit goes outside them.
>
> **Reward openness.** The score measures how traceable your history is, so disclosed AI use is never penalised.
>
> **Report research integrity.** Kobi calculates eight benchmarks from your own labelled cases, including citation integrity and reproducibility.
>
> **Stay in control of private work.** Private results appear only in GitHub checks unless you opt in to a public badge.

Screenshots and captions:

1. `screenshot-1-lookup.png`: Paste a repository, get a certificate
2. `screenshot-2-certificate.png`: See the human and AI split at a glance
3. `screenshot-3-files.png`: Trace contributions file by file

## 3. Before submitting

- [ ] A push and a pull request on a test repository both produce a Kobi check
- [ ] `/support` shows a working contact address
- [ ] You have read the privacy policy and it matches how you run Kobi
- [ ] `PUBLIC_URL` and `GITHUB_TOKEN` are set in Vercel
