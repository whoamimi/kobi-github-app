import { esc } from './badge.js';
import { BENCHMARKS } from './benchmarks.js';
import { CATALOGUE } from './catalogue.js';
import { article, kobi, table } from './pages.js';

const PLUGIN = 'https://github.com/whoamimi/kobi-wordpress-plugin';
const ACTION = 'whoamimi/kobi-github-app@v0';
const PROV = 'https://www.w3.org/TR/prov-dm/';

const code = (text) => `<div class="code"><pre tabindex="0"><code>${esc(text)}</code></pre><button class="copy" type="button" data-copy="${esc(text)}">Copy</button></div>`;
const c = (text) => `<code>${esc(text)}</code>`;
const note = (html) => `<p class="note-box"><b>NOTE:</b> ${html}</p>`;
const STANDARD_TERMS = `<h3>Standard terms</h3>
<p>The key words "shall", "should" and "may" in this document are to be interpreted as described in <a href="https://www.rfc-editor.org/info/bcp14">BCP 14</a>.</p>`;
const connected = (coreUrl) => (coreUrl
  ? `<p>This website obtains signed certificates from the Kobi Core server at ${c(coreUrl)}.</p>`
  : note('This website is not connected to a Kobi Core server and therefore issues no signed certificates. Repository badges and benchmark badges do not depend on one.'));

export const badgesPage = ({ installUrl, publicUrl, coreUrl }) => article({
  title: 'Badge lookup', installUrl, current: '/badges', wide: true, sections: true,
  description: 'Reference for Kobi certificate badges: acronym, protocol family, preview, metrics displayed and interpretation.',
  body: `<h2>Introduction</h2>
<p class="lead">This document specifies the badges that Kobi issues. A badge is an image that presents one or more results of a certificate. Each badge is identified by an acronym defined by Kobi. The prefix KR denotes a repository badge, KB a benchmark badge and KC a signed certificate badge.</p>
<label class="filter" for="filter">Find a badge<input id="filter" type="search" placeholder="Acronym, name, family or metric" autocomplete="off" enterkeyhint="search"></label>
<p class="hint" id="filter-count" role="status"></p>
${CATALOGUE.map((g) => `<section class="group" id="${g.id}"><h2>${g.title}</h2><p>${g.about}</p>
<p>The address of a badge consists of ${c(`${g.id === 'signed' ? coreUrl ?? 'https://YOUR-KOBI-CORE' : publicUrl}${g.address}`)} followed by the suffix shown below its preview.</p>
${g.id === 'signed' ? connected(coreUrl) : ''}
${table(g.title, ['Acronym', 'Protocol family', 'Badge preview', 'Metrics displayed', 'Notes'], g.badges.map((b) => [
    `<span class="acronym">${b.code}</span><span class="name">${b.name}</span>`,
    `${b.family}<small>${b.basis}</small>`,
    `<img src="/badges/${b.code}.svg" alt="Sample ${b.name} badge" height="20" loading="lazy">${b.path ? `<small>${c(b.path)}</small>` : ''}`,
    b.metrics.length > 1 ? `<ul>${b.metrics.map((m) => `<li>${m}</li>`).join('')}</ul>` : b.metrics[0],
    b.notes
  ]))}</section>`).join('\n')}
<h2>Display options</h2>
<p>The parameter ${c('theme=dark')} selects a dark background, for example ${c('.svg?theme=dark')} or ${c('.svg?show=score&theme=dark')}.</p>
<p>A badge is drawn in the same way as those of <a href="https://badgen.net">badgen.net</a>: the width of its text is computed from a table of character widths. Its design is that of the pill in the VitePress plugin, and is the same in every client. The avatar wears a cap if a result is missing or the status is not Traceable. By default, a badge is 38 pixels high and at most 420 pixels wide. Longer text is shortened, and the full statement is the title of the image. The size in use depends on where the badge is displayed:</p>
${table('Size of a badge', ['Location', 'Size'], [
    ['README files and other Markdown on GitHub', `The default size, reduced if the column is narrower. The parameter ${c('scale')}, from 0.5 to 3, changes it, for example ${c('.svg?scale=1.5')}`],
    ['VitePress plugin', '2.375 times the size of the surrounding text: 38 pixels high in 16-pixel text'],
    ['WordPress plugin', 'The same proportion, with text from 8 to 13 pixels. The badge is text instead of an image, and wraps in a narrow column']
  ])}
<p>The procedure for embedding a badge is described in <a href="/guides/github#markdown">GitHub App and Action</a>.</p>`
});

const GUIDES = [
  ['/guides/github', 'focus', 'GitHub App and Action', 'Installation of the app, and embedding of badges in Markdown documents and README files.'],
  ['/guides/wordpress', 'happy', 'WordPress plugin', 'Disclosure of how a post was produced, and display of repository certificates.'],
  ['/badges', 'thinking', 'Badge lookup', 'Appearance, metrics and interpretation of each badge.'],
  ['/services', 'idle', 'Provenance Services', 'Records, signatures, programming interface and W3C PROV export.']
];

export const guidesPage = ({ installUrl }) => article({
  title: 'Guides', installUrl, current: '/guides', wide: true, description: 'Documentation for the use of Kobi with GitHub and WordPress.',
  body: `<p class="lead">These guides describe the installation and use of Kobi with GitHub and WordPress.</p>
<ul class="cards">${GUIDES.map(([href, face, name, about]) => `<li><a class="card" href="${href}">${kobi(face)}<h3>${name}</h3><p>${about}</p></a></li>`).join('')}</ul>`
});

export const wordpressGuide = ({ installUrl, publicUrl }) => article({
  title: 'WordPress plugin', installUrl, current: '/guides', sections: true,
  description: 'Installation and configuration of Kobi AI for WordPress, disclosure of AI use in posts, and display of repository badges.',
  body: `<h2>Introduction</h2>
<h3>Overview</h3>
<p>Readers of a post often have no information about how it was produced. Kobi AI for WordPress presents the record behind a post: the declared use of AI, the sources cited and the date. It can also present the certificate of a GitHub repository.</p>
<h3>Scope</h3>
<p>This document describes the installation, configuration and maintenance of the plugin. The badges that it displays are specified in the <a href="/badges">badge lookup</a>.</p>
${STANDARD_TERMS}
<h2>Requirements</h2>
<p>The plugin requires WordPress 6.3 or later, PHP 7.4 or later, and an administrator account for installation. It does not require a Kobi account or an API key.</p>
<h2>Installation</h2>
<ol>
<li><a href="${PLUGIN}/releases/latest/download/kobi-ai.zip">Download the plugin</a>. The archive shall not be extracted.</li>
<li>In the WordPress dashboard, open <b>Plugins &gt; Add New Plugin &gt; Upload Plugin</b>, choose the file, then select <b>Install Now</b> and <b>Activate</b>.</li>
<li>Open <b>Settings &gt; Kobi AI</b>, set <b>Show on all blog posts</b> to above or below the post, and save.</li>
</ol>
<h2>Disclosure of AI use in a post</h2>
<p>The author declares the use of AI in the <b>Kobi AI</b> panel of the post settings. The permitted values are none, assisted, and written by AI. If no value is declared, the pill states this.</p>
${table('Pill types', ['Pill type', 'Information displayed'], [
    ['Certification (default)', '"Certified" or "Needs review", AI use and sources'],
    ['Facts', 'AI use, sources and date'],
    ['AI use, sources, or date only', 'The selected item only']
  ])}
<p>A post is certified when its author has declared the use of AI and the post links to at least one source on another website.</p>
${note('Certification concerns the completeness of the record. It is not a statement about the accuracy of the post.')}
<p>The pill is generated by the WordPress site from the post itself. No post identifier is required, and no data is sent to Kobi.</p>
<h2>Display of a repository certificate</h2>
<p>To display a certificate, add the <b>Kobi Certificate</b> block to a post or page and enter a public repository in the form ${c('owner/repo')}. Where blocks are not available, the following shortcode provides the same function:</p>
${code('[kobi_certificate repository="owner/repo" display="card" link="yes"]')}
${table('Shortcode attributes', ['Attribute', 'Permitted values'], [
    [c('repository'), `${c('owner/repo')} or a github.com address. If absent, the repository in Settings &gt; Kobi AI is used`],
    [c('display'), `${c('badge')} (default), ${c('card')}, or ${c('post')} for the reading pill`],
    [c('badge'), `${c('full')} (default), ${c('score')}, ${c('human')}, or a benchmark: ${BENCHMARKS.map((b) => c(b.id)).join(', ')}`],
    [c('pill'), `${c('certified')} (default), ${c('facts')}, ${c('ai')}, ${c('sources')} or ${c('date')}`],
    [c('theme'), `${c('light')} (default) or ${c('dark')}`],
    [c('link'), `${c('yes')} to link to the full certificate, or ${c('no')} (default)`]
  ])}
<p>To display a private repository, the <a href="/guides/github">GitHub App</a> shall be installed on it and ${c('"publicBadge": true')} shall be set in its ${c('.kobi/config.json')}.</p>
<h2>Use of a Kobi Core server</h2>
<p>By default, badges and certificates are obtained from ${c(publicUrl)}. To obtain them from another server, add the following filter to a plugin or to the ${c('functions.php')} file of the theme:</p>
${code("add_filter( 'kobi_ai_service_url', fn() => 'https://kobi.example.com' );")}
<h2>Updates</h2>
<p>To update the plugin, download the current version, upload it as described in the section on installation, and choose to replace the installed version. Settings are retained.</p>
<h2>Troubleshooting</h2>
<p>If Kobi has no result, nothing is displayed to visitors. The reason is displayed to signed-in users who open the page. The first audit of a large repository can take approximately one minute. Results are subsequently refreshed once an hour, or at the interval chosen in the settings.</p>
<p>Source code and complete documentation are available in the <a href="${PLUGIN}">plugin repository</a>.</p>`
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
  title: 'GitHub App and Action', installUrl, current: '/guides', sections: true,
  description: 'Installation of the Kobi GitHub App, embedding of badges in Markdown and README files, and use of the GitHub Action.',
  body: `<h2>Introduction</h2>
<h3>Overview</h3>
<p>Kobi can be used with GitHub in three ways. Badges present the certificate of a public repository and require no installation. The GitHub App adds checks to commits and pull requests. The GitHub Action writes badges into a README file.</p>
<h3>Scope</h3>
<p>This document describes the installation of the app, the construction of badge addresses, and the configuration of the Action. The meaning of each badge is specified in the <a href="/badges">badge lookup</a>.</p>
${STANDARD_TERMS}
<nav class="toc" aria-label="On this page"><a href="#app">GitHub App</a><a href="#markdown">Badges in Markdown</a><a href="#readme">Badges in a README</a><a href="#action">GitHub Action</a><a href="#updates">Versions and updates</a></nav>

<h2 id="app">GitHub App</h2>
<h3>Installation</h3>
<ol>
<li>${installUrl ? `<a href="${esc(installUrl)}">Install the app</a>` : 'Install the app'} and select the repositories that it may read.</li>
<li>Kobi adds a <b>Kobi / provenance</b> check to the latest commit of up to five of the selected repositories. Each remaining repository receives the check upon the next push to its default branch.</li>
<li>Kobi adds a <b>Kobi / agent boundary</b> check to each pull request. The check fails if a commit attributed to AI modifies a file outside the permitted boundary.</li>
</ol>
<h3>Agent policy</h3>
<p>The files that AI agents may modify are declared in ${c('.kobi/config.json')}. All fields are optional.</p>
${code(POLICY)}
<h3>Permissions</h3>
<p>The app has read access to repository contents and pull requests, and write access to checks only. It cannot modify files. Badges are therefore added either manually or by the Action.</p>

<h2 id="markdown">Badges in Markdown</h2>
<p>The following form generates the code for a badge. The result may be used in any document that supports Markdown images, such as a README file, a blog post or technical documentation.</p>
<form class="builder" id="builder" data-origin="${esc(publicUrl)}">
<label>GitHub username or organisation<input name="owner" placeholder="OWNER" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="39"></label>
<label>Repository<input name="repo" placeholder="REPO" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="100"></label>
<label>Badge<select name="badge"><option value="">Score and human share</option><option value="?show=score">Score only</option><option value="?show=human">Human share only</option><option value="?file=">One post or file</option>${BENCHMARKS.map((b) => `<option value="/${b.id}">${b.label}</option>`).join('')}</select></label>
<label>Theme<select name="theme"><option value="">Light</option><option value="dark">Dark</option></select></label>
<label class="wide" id="builder-file" hidden>Path of the post<input name="file" placeholder="posts/my-post.md" autocomplete="off" autocapitalize="none" spellcheck="false"></label>
<label class="wide">Format<select name="format"><option value="md">Markdown</option><option value="html">HTML</option></select></label>
</form>
<div class="preview" id="builder-preview"><img src="/badges/KR-FR.svg" alt="Badge preview" height="20"></div>
<p class="hint" id="builder-hint">Sample badge. Enter a repository to display its own badge.</p>
<div class="code"><pre tabindex="0"><code id="builder-code">${esc(`[![Kobi certificate](${publicUrl}/badge/OWNER/REPO.svg)](${publicUrl}/c/OWNER/REPO)`)}</code></pre><button class="copy" type="button" data-copy-from="builder-code">Copy</button></div>
<h3>Components of a badge address</h3>
${table('Components of a badge address', ['Component', 'Meaning', 'Source'], [
    [c('OWNER'), 'The GitHub username or organisation that owns the repository', `The first component of the repository address after ${c('github.com/')}`],
    [c('REPO'), 'The name of the repository', 'The second component of the repository address'],
    [c('?file=PATH'), 'A post, paper or other file in the repository', `The path of the file, for example ${c('posts/my-post.md')}. The file shall be listed on the certificate. The field ${c('documents')} in ${c('.kobi/config.json')} determines the files listed`],
    [c('ID'), 'A signed certificate', `The certificate number, which begins with ${c('KOBI-')}, in the Kobi / provenance check`]
  ])}
${note('GitHub is the only platform from which Kobi reads histories. A post is therefore identified by the path of its file in a repository. Posts in WordPress are described by the <a href="/guides/wordpress">WordPress plugin</a>.')}
<h3>Badge for a single file</h3>
${code(`[![Kobi file record](${publicUrl}/badge/OWNER/REPO.svg?file=posts%2Fmy-post.md)](${publicUrl}/c/OWNER/REPO)`)}
<h3>Badge for a signed certificate</h3>
<p>This badge refers to the certified commit and does not change with later commits. The badges described above refer to the current state of the default branch.</p>
${code(`[![Kobi certificate](${coreUrl ?? 'https://YOUR-KOBI-CORE'}/v1/certificates/ID/badge.svg)](${coreUrl ?? 'https://YOUR-KOBI-CORE'}/v1/certificates/ID/report.html)`)}
${coreUrl ? '' : connected(null)}

<h2 id="readme">Badges in a README</h2>
<ol>
<li>On GitHub, open the ${c('README.md')} file of the repository and select the pencil icon to edit it.</li>
<li>Insert the generated Markdown on the line below the title.</li>
<li>Select <b>Preview</b> to verify the result, then <b>Commit changes</b>.</li>
</ol>
<p>The following example shows a README file that contains a badge:</p>
${code(`# My project

[![Kobi certificate](${publicUrl}/badge/OWNER/REPO.svg)](${publicUrl}/c/OWNER/REPO)

What the project does.
`)}
<p>The badge image is updated automatically. GitHub caches images for several minutes. A change can therefore take approximately 10 minutes to appear if the app is installed, and up to 20 minutes otherwise.</p>

<h2 id="action">GitHub Action</h2>
<p>The Action writes badges between two markers in a README file and does not modify any other content. To use it, save the following workflow as ${c('.github/workflows/kobi-badge.yml')}:</p>
${code(WORKFLOW)}
<p>The workflow opens a pull request that contains the badges. This requires the following repository setting: <b>Settings &gt; Actions &gt; General &gt; Allow GitHub Actions to create and approve pull requests</b>.</p>
<h3>Placement</h3>
<p>The position of the badges may be specified by inserting the following markers. If the markers are absent, the Action inserts them below the first title.</p>
${code('<!-- kobi:start -->\n<!-- kobi:end -->')}
<h3>Inputs and outputs</h3>
${table('Inputs of the Action', ['Input', 'Description'], [
    [c('badges'), `A comma-separated list of badges: ${c('full')} (default), ${c('score')}, ${c('human')} or a benchmark, for example ${c('citations')}`],
    [c('readme'), `The file to which badges are written. The default is ${c('README.md')}. If empty, no file is written`],
    [c('theme'), `${c('light')} (default) or ${c('dark')}`],
    [c('repository'), 'The repository described by the badges. The default is the repository in which the workflow runs'],
    [c('minimum-score'), 'The minimum traceability score of the default branch. The job fails if the score is lower or absent. By default, no minimum applies'],
    [c('service-url'), `The address of the Kobi website. The default is ${c('https://kobi-github-app.vercel.app')}`]
  ])}
<p>The outputs are ${['changed', 'score', 'status', 'human-share', 'certificate'].map(c).join(', ')}.</p>
${note('The score describes the default branch, not the pull request on which a workflow runs. It can be up to 10 minutes old.')}

<h2 id="updates">Versions and updates</h2>
<ul>
<li><b>GitHub App.</b> The app runs on a server operated by Kobi. All installations use the deployed version, and no update is required in a repository. If a later version requires additional permissions, GitHub requests approval from the account owner.</li>
<li><b>GitHub Action.</b> The version is selected in the workflow. The tag ${c('v0')} refers to the latest release of that major version and moves with each release.</li>
<li><b>Fixed versions.</b> To use a fixed version, replace ${c('v0')} with the full commit identifier of a release. Dependabot can propose updates to it if the following is saved as ${c('.github/dependabot.yml')}:</li>
</ul>
${code(DEPENDABOT)}`
});

const SERVICES = [
  ['Certificates', 'Analyses a repository, then signs and registers the result', 'POST /v1/certificates'],
  ['Verification', 'Validates the signature, issuer, evidence, findings and revocation status', 'GET /v1/certificates/ID/verification'],
  ['Provenance view', 'Presents the evidence for each commit, declared research activities, and gaps in the record', 'GET /v1/certificates/ID/provenance'],
  ['PROV-DM export', 'Expresses a signed certificate and the statements about it as PROV-JSON', 'GET /v1/certificates/ID/prov'],
  ['Supplement', 'Reports coverage, uncertainty and the evidence for each file', 'GET /v1/certificates/ID/supplement'],
  ['Attestations', 'Records a statement by a registered person or body about a certificate, commit or file', 'POST /v1/attestations'],
  ['Agent sessions', 'Records the actions of an AI agent in one session, signed by the person accountable for it', 'POST /v1/agent-sessions'],
  ['Evaluations', 'Records formal proofs, reproduced files, citation records and assessments', 'POST /v1/evaluations'],
  ['Transparency', 'Proves that a certificate is in the log and that the log is append-only', 'GET /v1/registry/proof'],
  ['Registry log in PROV-DM', 'Expresses issued, added and revoked records as PROV-JSON', 'GET /v1/registry/prov'],
  ['Linked identities', 'Associates a GitHub account with an ORCID iD or an institution, at the request of its owner', 'GET /v1/identities']
];

const prov = (name, anchor) => `<a href="${PROV}#${anchor}">${name}</a>`;
const MAPPING = [
  ['Commit', prov('Entity', 'term-entity'), 'The state of the repository after the commit'],
  ['Making a commit', prov('Activity', 'term-Activity'), 'Carries the kind of contribution and the evidence for it'],
  ['Person, AI tool, Kobi', prov('Agent', 'term-agent'), `${c('prov:Person')} or ${c('prov:SoftwareAgent')}. An unattributed commit has no agent`],
  ['Certificate', prov('Bundle', 'term-bundle-entity'), 'Contains the history described, and is itself an entity with its own provenance'],
  ['Audit', prov('Activity', 'term-Activity'), `Associated with the attribution method, which is a ${prov('Plan', 'concept-plan')}`],
  ['Origin of a commit', prov('Generation', 'term-Generation'), c('wasGeneratedBy')],
  ['Parent commit', `${prov('Usage', 'term-Usage')} and ${prov('Derivation', 'term-Derivation')}`, `${c('used')}, and ${c('wasDerivedFrom')} with the type of a revision`],
  ['Participation in a commit', prov('Association', 'term-Association'), c('wasAssociatedWith')],
  ['AI tool used by a person', prov('Delegation', 'term-delegation'), `${c('actedOnBehalfOf')} the person`],
  ['Issuer', prov('Attribution', 'term-attribution'), `The certificate ${c('wasAttributedTo')} Kobi`]
];

export const servicesPage = ({ installUrl, publicUrl, coreUrl }) => article({
  title: 'Kobi Provenance Services', installUrl, current: '/services', wide: true, sections: true,
  description: 'The records that Kobi produces, signs and verifies, the Kobi Core API, and the mapping to W3C PROV-DM.',
  body: `<h2>Introduction</h2>
<h3>Overview</h3>
<p>Works are increasingly produced by people in combination with AI systems. The history of a repository records the changes to a work, but does not by itself establish who or what contributed them, or how complete that record is.</p>
<p>Kobi Provenance Services address this by recording the contributions of people and AI systems to a work, and by enabling any party to verify the record. This website analyses repositories. Kobi Core signs certificates and maintains the registry.</p>
<h3>Scope</h3>
<p>This document describes the services available on this website and in Kobi Core, and the mapping of their records to the W3C provenance data model. It does not assess whether the content of a work is correct.</p>
<h2>Glossary</h2>
<dl class="terms">
<dt>Certificate</dt><dd>A record of the contribution history of a repository at a given commit. A certificate is signed only if Kobi Core issues it.</dd>
<dt>Declared evidence</dt><dd>Information about authorship that is present in the history of a repository, such as commit authors, co-author trailers and signatures.</dd>
<dt>Traceability score</dt><dd>A value from 0 to 10 that expresses how completely contributions can be traced. It does not measure the proportion of human work.</dd>
<dt>Attestation</dt><dd>A signed statement by a registered person or body about a certificate, a commit or a file.</dd>
<dt>Registry</dt><dd>The append-only log in which Kobi Core records certificates, statements and revocations.</dd>
</dl>
<h2>Services on this website</h2>
<p>The following services are available for any public repository. No API key is required.</p>
${table('Services on this website', ['Service', 'Description', 'Address'], [
    ['Certificate page', 'Score, human and AI contribution, files and flags', c('/c/OWNER/REPO')],
    ['Badges', `Images for README files and posts, as specified in the <a href="/badges">badge lookup</a>`, c('/badge/OWNER/REPO.svg')],
    ['Report', 'The content of the certificate page as JSON', c('/api/audit/OWNER/REPO')],
    ['Provenance export', 'The commit history in the W3C PROV data model, as PROV-JSON', c('/api/prov/OWNER/REPO')]
  ])}
<h2>Services in Kobi Core</h2>
${connected(coreUrl)}
<p>Reading and verification are open to any party. Requests that create or modify records require an API key.</p>
${table('Services in Kobi Core', ['Service', 'Description', 'Principal address'], SERVICES.map(([a, b, d]) => [a, b, c(d)]))}
<p>A signed certificate is an <a href="https://github.com/in-toto/attestation">in-toto statement</a> in a <a href="https://github.com/secure-systems-lab/dsse">DSSE envelope</a>, signed with Ed25519. It contains account names, file names and commit identifiers. It does not contain email addresses or commit messages.</p>
<h2 id="prov">Provenance data model</h2>
<p>The exports of this website and of Kobi Core conform to <a href="${PROV}">PROV-DM</a>, the W3C data model for provenance, and can be processed by other tools that support it. The following table specifies how the records of this website map to that model.</p>
${table('Mapping of Kobi records to PROV-DM', ['Kobi record', 'PROV-DM concept', 'Details'], MAPPING)}
<p>Attributes with the prefix ${c('kobi:')} are extensions defined by Kobi, as PROV-DM permits. The export of this website contains the GitHub account names associated with commits and is therefore available for public repositories only. The following command retrieves it:</p>
${code(`curl ${publicUrl}/api/prov/OWNER/REPO`)}
<h3>Additional records in Kobi Core</h3>
<p>Kobi Core applies the same model to signed certificates. It additionally describes the following:</p>
<ul>
<li>the versions of each file, as ${prov('specializations', 'term-specialization')} of the file</li>
<li>attestations, evaluations and agent sessions, each attributed to the person or body that signed it</li>
<li>a linked ORCID iD, as an ${prov('alternate', 'term-alternate')} of the GitHub account</li>
<li>revocation, as an ${prov('invalidation', 'term-Invalidation')}</li>
<li>the log of the registry, as a ${prov('collection', 'term-collection')} of entries</li>
</ul>
<p>Kobi Core assigns no PROV agent type to a GitHub account, because the evidence does not establish whether a person, an organisation or a program uses it. The registry rejects a certificate that has no valid form in PROV-DM. The following command retrieves the export of a certificate:</p>
${code(`curl ${coreUrl ?? 'https://YOUR-KOBI-CORE'}/v1/certificates/ID/prov`)}
<h2>Limitations</h2>
<ul>
<li>Kobi evaluates declared evidence. AI use that is not declared is reported as human.</li>
<li>Any party with push access to a repository can forge the author of a commit.</li>
<li>A valid signature demonstrates that a record has not been altered. It does not demonstrate that the content is correct.</li>
</ul>`
});
