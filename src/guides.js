import { esc } from './badge.js';
import { BENCHMARKS } from './benchmarks.js';
import { CATALOGUE } from './catalogue.js';
import { article, kobi, table } from './pages.js';

const PLUGIN = 'https://github.com/whoamimi/kobi-wordpress-plugin';
const ACTION = 'whoamimi/kobi-github-app@v0';
const PROV = 'https://www.w3.org/TR/prov-dm/';

const code = (text) => `<div class="code"><pre tabindex="0"><code>${esc(text)}</code></pre><button class="copy" type="button" data-copy="${esc(text)}">Copy</button></div>`;
const c = (text) => `<code>${esc(text)}</code>`;
const note = (html) => `<p class="note-box">${html}</p>`;
const connected = (coreUrl) => (coreUrl
  ? `<p>This website signs certificates with the Kobi Core server at ${c(coreUrl)}.</p>`
  : note('This website is not connected to a Kobi Core server yet, so it issues no signed certificates. Repository and benchmark badges work without one.'));

export const badgesPage = ({ installUrl, publicUrl, coreUrl }) => article({
  title: 'Badge lookup', installUrl, current: '/badges', wide: true,
  description: 'Every Kobi certificate badge: its code, protocol family, what it looks like, the metrics it shows and how to read it.',
  body: `<p class="lead">Every badge Kobi can issue, with a sample of each. The codes are Kobi's own: KR for repository badges, KB for benchmarks and KC for signed certificates.</p>
<label class="filter" for="filter">Find a badge<input id="filter" type="search" placeholder="Code, name, family or metric" autocomplete="off" enterkeyhint="search"></label>
<p class="hint" id="filter-count" role="status"></p>
${CATALOGUE.map((g) => `<section class="group" id="${g.id}"><h2>${g.title}</h2><p>${g.about}</p>
<p>Address: ${c(`${g.id === 'signed' ? coreUrl ?? 'https://YOUR-KOBI-CORE' : publicUrl}${g.address}`)}, followed by the ending shown under each preview.</p>
${g.id === 'signed' ? connected(coreUrl) : ''}
${table(g.title, ['Acronym', 'Protocol family', 'Badge preview', 'Metrics displayed', 'Notes'], g.badges.map((b) => [
    `<span class="acronym">${b.code}</span><span class="name">${b.name}</span>`,
    `${b.family}<small>${b.basis}</small>`,
    `<img src="/badges/${b.code}.svg" alt="Sample ${b.name} badge" height="65" loading="lazy">${b.path ? `<small>${c(b.path)}</small>` : ''}`,
    b.metrics.length > 1 ? `<ul>${b.metrics.map((m) => `<li>${m}</li>`).join('')}</ul>` : b.metrics[0],
    b.notes
  ]))}</section>`).join('\n')}
<h2>Options</h2>
<p>Add ${c('theme=dark')} for a dark background, as in ${c('.svg?theme=dark')} or ${c('.svg?show=score&theme=dark')}. Badges that need review, are drafts or have no result keep their own colour.</p>
<p><a href="/guides/github">How to add a badge to Markdown or a README</a></p>`
});

const GUIDES = [
  ['/guides/github', 'focus', 'GitHub App and Action', 'Check every pull request, and put a badge in Markdown or a README.'],
  ['/guides/wordpress', 'happy', 'WordPress plugin', 'Show how a post was made, or the certificate of a repository.'],
  ['/badges', 'thinking', 'Badge lookup', 'What each badge looks like, and what it measures.'],
  ['/services', 'idle', 'Provenance Services', 'What Kobi records and signs, its API, and the W3C PROV export.']
];

export const guidesPage = ({ installUrl }) => article({
  title: 'Guides', installUrl, current: '/guides', wide: true, description: 'How to use Kobi with GitHub and WordPress.',
  body: `<ul class="cards">${GUIDES.map(([href, face, name, about]) => `<li><a class="card" href="${href}">${kobi(face)}<h3>${name}</h3><p>${about}</p></a></li>`).join('')}</ul>`
});

export const wordpressGuide = ({ installUrl, publicUrl }) => article({
  title: 'Use the WordPress plugin', installUrl, current: '/guides',
  description: 'Install Kobi AI for WordPress, state how a post was made, and show repository badges.',
  body: `<p class="lead">Kobi AI shows readers the record behind a post: how AI was used, its sources and its date. It can also show the certificate of a GitHub repository.</p>
<p>You need WordPress 6.3 or later, PHP 7.4 or later, and an administrator account. No Kobi account or API key is needed.</p>
<h2>Install it</h2>
<ol>
<li><a href="${PLUGIN}/releases/latest/download/kobi-ai.zip">Download the plugin</a>. Keep the file zipped.</li>
<li>In your WordPress dashboard, go to <b>Plugins &gt; Add New Plugin &gt; Upload Plugin</b>, choose the file, then select <b>Install Now</b> and <b>Activate</b>.</li>
<li>Go to <b>Settings &gt; Kobi AI</b>, set <b>Show on all blog posts</b> to above or below the post, and save.</li>
</ol>
<h2>State how a post was made</h2>
<p>When you edit a post, choose its AI use in the <b>Kobi AI</b> panel of the post settings: none, assisted, or written by AI. If you do not say, the pill says so.</p>
${table('Pill types', ['Pill type', 'Shows'], [
    ['Certification (default)', '"Certified" or "Needs review", AI use and sources'],
    ['Facts', 'AI use, sources and date'],
    ['AI use, sources, or date only', 'That one fact']
  ])}
<p>A post is certified when its author has stated the AI use and it links to at least one source on another site. This is about the record, not about whether the post is accurate.</p>
<p>The pill is drawn by your own site from the post itself, so there is no post number to look up and nothing is sent to Kobi.</p>
<h2>Show a repository</h2>
<p>Add the <b>Kobi Certificate</b> block to a post or page and enter a public repository, such as ${c('owner/repo')}. Where blocks are not available, use the shortcode:</p>
${code('[kobi_certificate repository="owner/repo" display="card" link="yes"]')}
${table('Shortcode options', ['Option', 'Values'], [
    [c('repository'), `${c('owner/repo')} or a github.com address. If left out, the one in Settings &gt; Kobi AI`],
    [c('display'), `${c('badge')} (default), ${c('card')}, or ${c('post')} for the reading pill`],
    [c('badge'), `${c('full')} (default), ${c('score')}, ${c('human')}, or a benchmark: ${BENCHMARKS.map((b) => c(b.id)).join(', ')}`],
    [c('pill'), `${c('certified')} (default), ${c('facts')}, ${c('ai')}, ${c('sources')} or ${c('date')}`],
    [c('theme'), `${c('light')} (default) or ${c('dark')}`],
    [c('link'), `${c('yes')} to link to the full certificate. Default: ${c('no')}`]
  ])}
<p>For a private repository, install the <a href="/guides/github">GitHub App</a> and set ${c('"publicBadge": true')} in its ${c('.kobi/config.json')}.</p>
<h2>Use a Kobi Core server</h2>
<p>To get badges and certificates from your own server instead of ${c(publicUrl)}, add this to a small plugin or to the theme's ${c('functions.php')}:</p>
${code("add_filter( 'kobi_ai_service_url', fn() => 'https://kobi.example.com' );")}
<h2>Update it</h2>
<p>Download and upload the plugin again, and choose to replace the current version. Your settings are kept.</p>
<h2>If nothing appears</h2>
<p>Visitors see nothing when Kobi has no result. Sign in and open the page to see the reason. The first audit of a large repository can take a minute. After that, results refresh once an hour, or as you choose in the settings.</p>
<p><a href="${PLUGIN}">Source code and full documentation</a></p>`
});

const WORKFLOW = `name: Kobi badge

on:
  workflow_dispatch:
  push:
    branches: [main]
    paths: [.github/workflows/kobi-badge.yml]

permissions:
  contents: write
  pull-requests: write

concurrency: kobi-badge

jobs:
  badge:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
      - id: kobi
        uses: ${ACTION}
        with:
          badges: full, citations
      - if: steps.kobi.outputs.changed == 'true'
        env:
          GH_TOKEN: \${{ github.token }}
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git switch -C kobi/badge
          git commit -am "Update the Kobi badge"
          git push --force origin kobi/badge
          gh pr view kobi/badge --json state -q .state | grep -q OPEN || gh pr create --fill --head kobi/badge
`;

const DEPENDABOT = `version: 2
updates:
  - package-ecosystem: github-actions
    directory: /
    schedule:
      interval: weekly
`;

const POLICY = `{
  "documents": ["posts/**", "paper/*.md"],
  "agents": {
    "allow": ["docs/**", "src/**"],
    "deny": ["docs/results/**"]
  }
}
`;

export const githubGuide = ({ installUrl, publicUrl, coreUrl }) => article({
  title: 'Use the GitHub App and Action', installUrl, current: '/guides',
  description: 'Install the Kobi GitHub App, add a badge to Markdown or a README, and keep it up to date with a GitHub Action.',
  body: `<p class="lead">A badge needs no installation. Install the app for checks on pull requests, and use the Action to put badges in your README for you.</p>
<nav class="toc" aria-label="On this page"><a href="#app">The app</a><a href="#markdown">A badge in Markdown</a><a href="#readme">A badge in a README</a><a href="#action">The Action</a><a href="#updates">Updates</a></nav>

<h2 id="app">Install the app</h2>
<ol>
<li>${installUrl ? `<a href="${esc(installUrl)}">Install the app</a>` : 'Install the app'} and choose the repositories it may read.</li>
<li>Kobi adds a <b>Kobi / provenance</b> check to the latest commit of up to five of them. The others get theirs on the next push to the default branch.</li>
<li>Open a pull request to see <b>Kobi / agent boundary</b>. It fails when an AI commit changes a file you have not permitted.</li>
</ol>
<p>Say what agents may change in ${c('.kobi/config.json')}. All fields are optional:</p>
${code(POLICY)}
<p>The app reads code and pull requests, and writes only checks. It cannot change your files, which is why adding a badge is up to you or the Action.</p>

<h2 id="markdown">Add a badge to Markdown</h2>
<p>Fill in your own details and copy the result. It works anywhere that shows Markdown images, such as a README, a blog post or documentation.</p>
<form class="builder" id="builder" data-origin="${esc(publicUrl)}">
<label>GitHub username or organisation<input name="owner" placeholder="OWNER" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="39"></label>
<label>Repository<input name="repo" placeholder="REPO" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="100"></label>
<label>Badge<select name="badge"><option value="">Score and human share</option><option value="?show=score">Score only</option><option value="?show=human">Human share only</option><option value="?file=">One post or file</option>${BENCHMARKS.map((b) => `<option value="/${b.id}">${b.label}</option>`).join('')}</select></label>
<label>Theme<select name="theme"><option value="">Light</option><option value="dark">Dark</option></select></label>
<label class="wide" id="builder-file" hidden>Path of the post<input name="file" placeholder="posts/my-post.md" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
<label class="wide">Format<select name="format"><option value="md">Markdown</option><option value="html">HTML</option></select></label>
</form>
<div class="preview" id="builder-preview"><img src="/badges/KR-FR.svg" alt="Badge preview" height="65"></div>
<p class="hint" id="builder-hint">This is a sample. Enter a repository to see its own badge.</p>
<div class="code"><pre tabindex="0"><code id="builder-code">${esc(`[![Kobi certificate](${publicUrl}/badge/OWNER/REPO.svg)](${publicUrl}/c/OWNER/REPO)`)}</code></pre><button class="copy" type="button" data-copy-from="builder-code">Copy</button></div>
<h3>What goes in the address</h3>
${table('Parts of a badge address', ['Part', 'What to put there', 'Where to find it'], [
    [c('OWNER'), 'Your GitHub username or organisation', `The first part of the repository's address, after ${c('github.com/')}`],
    [c('REPO'), 'The repository', 'The second part'],
    [c('?file=PATH'), 'One post, paper or other file in the repository', `Its path, such as ${c('posts/my-post.md')}. It must be among the files on the certificate; ${c('documents')} in ${c('.kobi/config.json')} chooses them`],
    [c('ID'), 'One signed certificate', `The number that starts with ${c('KOBI-')}, in the Kobi / provenance check`]
  ])}
<p>GitHub is the only platform Kobi reads histories from, so posts are named by their file in a repository. Posts in WordPress use the <a href="/guides/wordpress">plugin</a> instead.</p>
<h3>One post</h3>
${code(`[![Kobi file record](${publicUrl}/badge/OWNER/REPO.svg?file=posts%2Fmy-post.md)](${publicUrl}/c/OWNER/REPO)`)}
<h3>One signed certificate</h3>
<p>This badge stays with the certified commit, while the ones above follow the default branch.</p>
${code(`[![Kobi certificate](${coreUrl ?? 'https://YOUR-KOBI-CORE'}/v1/certificates/ID/badge.svg)](${coreUrl ?? 'https://YOUR-KOBI-CORE'}/v1/certificates/ID/report.html)`)}
${coreUrl ? '' : connected(null)}

<h2 id="readme">Add a badge to a README</h2>
<ol>
<li>On GitHub, open your repository's ${c('README.md')} and select the pencil to edit it.</li>
<li>Paste the Markdown from above on the line below the title.</li>
<li>Select <b>Preview</b> to check it, then <b>Commit changes</b>.</li>
</ol>
<p>It then looks like this:</p>
${code(`# My project

[![Kobi certificate](${publicUrl}/badge/OWNER/REPO.svg)](${publicUrl}/c/OWNER/REPO)

What the project does.
`)}
<p>The image updates by itself. GitHub keeps a copy for a few minutes, so a change can take about 10 minutes to show with the app installed, and up to 20 without.</p>

<h2 id="action">Let the Action do it</h2>
<p>The Action writes the badges into your README between two markers, and leaves everything else as it is. Save this as ${c('.github/workflows/kobi-badge.yml')}:</p>
${code(WORKFLOW)}
<p>It opens a pull request with the badges. For that, allow it once: <b>Settings &gt; Actions &gt; General &gt; Allow GitHub Actions to create and approve pull requests</b>.</p>
<p>To choose the place, add the markers yourself. Without them, the Action puts them under the first title.</p>
${code('<!-- kobi:start -->\n<!-- kobi:end -->')}
${table('Inputs of the Action', ['Input', 'What it does'], [
    [c('badges'), `Badges to show, separated by commas: ${c('full')} (default), ${c('score')}, ${c('human')} or a benchmark, such as ${c('citations')}`],
    [c('readme'), `File to write to. Default: ${c('README.md')}. Leave empty to write nothing`],
    [c('theme'), `${c('light')} (default) or ${c('dark')}`],
    [c('repository'), 'Default: the repository the workflow runs in'],
    [c('minimum-score'), 'Fails the job when the traceability score of the default branch is lower, or there is none. Default: no minimum'],
    [c('service-url'), `Default: ${c('https://kobi-github-app.vercel.app')}`]
  ])}
<p>Outputs: ${['changed', 'score', 'status', 'human-share', 'certificate'].map(c).join(', ')}. The score can be up to 10 minutes old. It describes the default branch, not the pull request that a workflow runs on.</p>

<h2 id="updates">Stay up to date</h2>
<ul>
<li><b>The app</b> runs on Kobi's server. Every repository uses the current version from the moment it is installed, so there is nothing to update. If a new version needs more access, GitHub asks you first.</li>
<li><b>The Action</b> is a version you choose. ${c('@v0')} moves with each release, so you get updates without doing anything.</li>
<li><b>For a fixed version</b>, use the full commit ID of a release in place of ${c('v0')}, and let Dependabot propose updates. Save this as ${c('.github/dependabot.yml')}:</li>
</ul>
${code(DEPENDABOT)}`
});

const SERVICES = [
  ['Certificates', 'Analyses a repository, signs the result and registers it', 'POST /v1/certificates'],
  ['Verification', 'Checks the signature, issuer, evidence, findings and revocation', 'GET /v1/certificates/ID/verification'],
  ['Provenance view', 'Evidence for each commit, declared research activities, and gaps', 'GET /v1/certificates/ID/provenance'],
  ['PROV-DM export', 'A signed certificate and every statement about it, as PROV-JSON', 'GET /v1/certificates/ID/prov'],
  ['Supplement', 'Coverage, uncertainty and evidence for each file', 'GET /v1/certificates/ID/supplement'],
  ['Attestations', 'Lets a registered person or body say something about a certificate, commit or file', 'POST /v1/attestations'],
  ['Agent sessions', 'What an AI agent did in one session, signed by the person who answers for it', 'POST /v1/agent-sessions'],
  ['Evaluations', 'Formal proofs, reproduced files, citation records and assessments', 'POST /v1/evaluations'],
  ['Transparency', 'Proof that a certificate is in the log, and that the log has only grown', 'GET /v1/registry/proof'],
  ['Registry log in PROV-DM', 'What was issued, added and revoked, as PROV-JSON', 'GET /v1/registry/prov'],
  ['Linked identities', 'Connects a GitHub account to an ORCID iD or an institution, by its owner', 'GET /v1/identities']
];

const prov = (name, anchor) => `<a href="${PROV}#${anchor}">${name}</a>`;
const MAPPING = [
  ['Commit', prov('Entity', 'term-entity'), 'The state of the repository after it'],
  ['Making a commit', prov('Activity', 'term-Activity'), 'With the kind of contribution and the evidence for it'],
  ['Person, AI tool, Kobi', prov('Agent', 'term-agent'), `${c('prov:Person')} or ${c('prov:SoftwareAgent')}. Unattributed commits name no agent`],
  ['Certificate', prov('Bundle', 'term-bundle-entity'), 'The history it describes, as an entity with its own provenance'],
  ['Audit', prov('Activity', 'term-Activity'), `Follows the attribution method, a ${prov('Plan', 'concept-plan')}`],
  ['How a commit came about', prov('Generation', 'term-Generation'), c('wasGeneratedBy')],
  ['Parent commit', `${prov('Usage', 'term-Usage')} and ${prov('Derivation', 'term-Derivation')}`, `${c('used')}, and ${c('wasDerivedFrom')} as a revision`],
  ['Who took part', prov('Association', 'term-Association'), c('wasAssociatedWith')],
  ['AI tool used by a person', prov('Delegation', 'term-delegation'), `${c('actedOnBehalfOf')} the person`],
  ['Issuer', prov('Attribution', 'term-attribution'), `The certificate ${c('wasAttributedTo')} Kobi`]
];

export const servicesPage = ({ installUrl, publicUrl, coreUrl }) => article({
  title: 'Kobi Provenance Services', installUrl, current: '/services', wide: true,
  description: 'What Kobi records, signs and verifies about human and AI contributions, its API, and its W3C PROV-DM export.',
  body: `<p class="lead">Kobi records who and what contributed to a work, and lets anyone check that record later. This website reads repositories. Kobi Core signs certificates and keeps the registry.</p>
<h2>On this website</h2>
<p>Open to anyone, for any public repository. No key needed.</p>
${table('Services on this website', ['Service', 'What it gives', 'Address'], [
    ['Certificate page', 'Score, human and AI split, files and flags', c('/c/OWNER/REPO')],
    ['Badges', `Images for a README or a post. See the <a href="/badges">badge lookup</a>`, c('/badge/OWNER/REPO.svg')],
    ['Report', 'The same results as JSON', c('/api/audit/OWNER/REPO')],
    ['Provenance export', 'The commit history in the W3C PROV data model, as PROV-JSON', c('/api/prov/OWNER/REPO')]
  ])}
<h2>In Kobi Core</h2>
${connected(coreUrl)}
<p>Reading and verifying are open. Requests that change something need an API key.</p>
${table('Services in Kobi Core', ['Service', 'What it does', 'Main address'], SERVICES.map(([a, b, d]) => [a, b, c(d)]))}
<p>Certificates are <a href="https://github.com/in-toto/attestation">in-toto statements</a> in a <a href="https://github.com/secure-systems-lab/dsse">DSSE envelope</a>, signed with Ed25519. They hold account names, file names and commit identifiers, but no email addresses or commit messages.</p>
<h2 id="prov">The provenance model</h2>
<p>Both exports, this website's and Kobi Core's, follow <a href="${PROV}">PROV-DM</a>, the W3C's data model for provenance, so that other tools can read them. This is where each part of this website's record belongs in the model:</p>
${table('Kobi records in PROV-DM', ['In Kobi', 'In PROV-DM', 'Details'], MAPPING)}
<p>Fields with the prefix ${c('kobi:')} are Kobi's own additions, which PROV-DM allows. This website's export names the GitHub accounts behind the commits, so it covers public repositories only. Get it with:</p>
${code(`curl ${publicUrl}/api/prov/OWNER/REPO`)}
<h3>What Kobi Core adds</h3>
<p>Kobi Core uses the same model for signed certificates, and also describes:</p>
<ul>
<li>the versions of each file, as ${prov('specializations', 'term-specialization')} of the file</li>
<li>attestations, evaluations and agent sessions, each attributed to the person or body that signed it</li>
<li>a linked ORCID iD, as an ${prov('alternate', 'term-alternate')} of the GitHub account</li>
<li>revocation, as an ${prov('invalidation', 'term-Invalidation')}</li>
<li>the registry's log, as a ${prov('collection', 'term-collection')} of entries</li>
</ul>
<p>It gives an account no PROV agent type, because its evidence does not say whether a person, an organisation or a program uses it. The registry refuses a certificate that has no valid form in PROV-DM.</p>
${code(`curl ${coreUrl ?? 'https://YOUR-KOBI-CORE'}/v1/certificates/ID/prov`)}
<h2>What it does not show</h2>
<p>Kobi reads declared evidence. AI use that nobody recorded appears as human, and commit authors can be forged by anyone who can push. A valid signature shows that a record is unaltered, not that it is right.</p>`
});
