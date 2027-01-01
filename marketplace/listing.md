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

> Databy Kobi reports the contributions of people and AI systems to a repository, evaluates the traceability of the contribution history, and publishes the result as a README badge.
>
> - **Contribution badge:** Presents the human and AI contribution, linked to a certificate of the supporting evidence.
> - **Agent boundaries:** Fails the pull request check when an AI commit modifies files outside the permitted boundary.
> - **Research integrity:** Publishes badges for eight benchmarks, including citation integrity and reproducibility.
>
> Kobi evaluates declared evidence, such as commit authors and co-author trailers. It cannot detect AI use that is not declared.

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
| Primary category | Code review |
| Secondary category | Security |
| Pricing plan | Free |
| Marketplace webhook | Same URL and secret as above, content type `application/json` |
| Logo, badge colour | `logo.png`, `#1752C9` |
| Feature card | `feature-card.png`, white text |

Introductory description:

> Databy Kobi analyses the git history of a repository, reports the contributions of people and AI systems, evaluates the traceability of the record, and publishes the result as a README badge. It also verifies that AI agents modify only permitted files.

Detailed description (400 to 2,000 characters):

> ## Capabilities
> - Quantifies the contributions of human authors and AI systems to a repository
> - Evaluates the traceability of the contribution history on a scale from 0 to 10
> - Publishes the assessment as an embeddable badge, linked to a certificate of supporting evidence
> - Fails the pull request check when an AI-attributed commit modifies a restricted file
> - Computes eight research integrity benchmarks from labelled cases that the repository supplies
>
> ## Benefits
> - **Agentic safety:** Holds AI agents to an explicit, version-controlled policy on which files they may modify.
> - **Research integrity:** Provides reviewers and readers with verifiable evidence of how a work was produced.
> - **Transparent disclosure:** Assesses traceability rather than the proportion of human authorship, so disclosing AI assistance does not in itself lower the score.
> - **Confidentiality by default:** Restricts private repository results to GitHub checks unless the repository enables a public badge.
>
> ## Getting Started
> **Requirements:**
> - **Plan:** Free of charge.
> - **User Permissions:** Permission to install GitHub Apps on the repository.
> - **Availability:** Generally available, with no waitlist.
>
> **Setup Process:**
> 1. Install Databy Kobi and select the repositories to be assessed.
> 2. Review the first Kobi check on the latest commit, and the check on each pull request.
> 3. Copy the badge from the certificate page into the README file.
>
> ## Example Applications
> - Document human and AI contributions before submitting a manuscript
> - Protect experimental results from modification by AI agents
> - Assess any public repository, without installation, at https://kobi-github-app.vercel.app
>
> ## Scope and Limitations
> Kobi relies on declared evidence, including commit authorship and co-author trailers. It cannot detect undisclosed AI assistance.

Transparency disclosures:

> ## System Overview
> Databy Kobi applies fixed, documented rules to repository metadata. It does not use machine learning or generative AI, and it does not train AI models on user data.
>
> ## Permissions
> - **Read:** contents, metadata and pull requests
> - **Write:** checks only. Kobi cannot modify code, branches or settings.
>
> ## Security
> - Authenticates with short-lived GitHub installation tokens
> - Verifies the HMAC-SHA256 signature of every webhook
> - Encrypts traffic over HTTPS
> - Reads agent policy from the base branch, so a pull request cannot relax its own restrictions
>
> ## Data Governance
> - **Processed:** commit history, pull request commits and reviews, and `.kobi/` files. GitHub includes code changes in commit details; Kobi uses only file names and line counts.
> - **Retention:** no database. Reports remain in server memory and a temporary Vercel cache for up to 24 hours.
> - **Confidentiality:** private repository results appear only in GitHub checks unless the repository enables a public badge.
> - **Hosting:** Vercel, which retains server logs.
>
> ## Risk Management
> - **Undisclosed AI use:** Kobi cannot detect it, and such work appears as human.
> - **Misattribution:** commit metadata can be incomplete or falsified. Kobi reports a confidence level and leaves unlinked authors unattributed.
> - **Human oversight:** results are advisory evidence. They must not serve as the sole basis for employment, academic or disciplinary decisions.
> - **Self-reported benchmarks:** results derived from cases supplied by a repository are labelled as such.
>
> ## Compliance
> - **EU AI Act:** the publisher's self-assessment is that Kobi is not a high-risk AI system. No external assessment has been conducted.
> - **Certifications:** none held at present, including SOC 2 and ISO 27001. No audit reports are available.
> - **Privacy policy:** https://kobi-github-app.vercel.app/privacy
> - **Security contact:** https://kobi-github-app.vercel.app/support

Screenshots and captions:

1. `screenshot-1-lookup.png`: Request a certificate for a repository
2. `screenshot-2-certificate.png`: Overview of human and AI contributions
3. `screenshot-3-files.png`: Contributions to each file

## 3. Before submitting

- [ ] A push and a pull request on a test repository both produce a Kobi check
- [ ] `/support` shows a working contact address
- [ ] You have read the privacy policy and it matches how you run Kobi
- [ ] `PUBLIC_URL` and `GITHUB_TOKEN` are set in Vercel
