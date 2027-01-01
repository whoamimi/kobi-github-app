import { humanShareRange } from './attribution.js';
import { BENCHMARKS, MIN_CASES } from './benchmarks.js';
import { aiSpan, esc, formatDate, mascot, percent, span, statusLabel } from './badge.js';

const FACES = {
  idle: ['M41 46Q38 52 41 58', 'M59 46Q62 52 59 58'],
  focus: ['M41 46Q38 52 41 58', 'M57 47L63 52 57 57'],
  thinking: ['M43 47L38 52 43 57', 'M57 47L62 52 57 57'],
  happy: ['M36 56Q40 47 44 56', 'M56 56Q60 47 64 56']
};
export const kobi = (face = 'idle', attrs = 'class="mark"') => `<svg viewBox="0 0 100 100" ${attrs} aria-hidden="true"><g class="body">${
  [[50, 26], [74.7, 44], [65.3, 73], [34.7, 73], [25.3, 44]].map(([x, y], i) => `<circle class="lobe" style="animation-delay:${-0.8 * i}s" cx="${x}" cy="${y}" r="21"/>`).join('')
}<circle cx="50" cy="52" r="26"/></g><g class="look"><g class="blink" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="${FACES[face][0]}"/><path d="${FACES[face][1]}"/></g></g></svg>`;

const icon = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const SECTIONS = [
  ['/', 'Home', 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z'],
  ['/badges', 'Badges', 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM9 13.2L7.5 21l4.5-2.5L16.5 21 15 13.2'],
  ['/guides', 'Guides', 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13'],
  ['/services', 'Services', 'M12 3l8 3v6c0 4.5-3.3 7.7-8 9-4.7-1.3-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5']
];
const here = (href, current) => (href === current ? ' aria-current="page"' : '');

/** The bar at the bottom of a phone screen. The links in the header take its place on wider ones. */
const tabs = (current) => `<nav class="tabs" aria-label="Sections">${SECTIONS.map(([href, name, d]) => `<a href="${href}"${here(href, current)}>${icon(d)}<span>${name}</span></a>`).join('')}</nav>`;

const header = ({ installUrl, current }) => `<header class="nav">
<a class="brand" href="/">${kobi()}Kobi</a>
<nav aria-label="Main">
${SECTIONS.slice(1).map(([href, name]) => `<a class="link" href="${href}"${here(href, current)}>${name}</a>`).join('\n')}
<button class="round" id="theme" type="button" aria-label="Switch light and dark mode">${icon('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z')}</button>
${install(installUrl)}
</nav>
</header>`;

/** A table that turns into a list of cards on a narrow screen. The roles keep it a table to screen readers there. */
export const table = (label, heads, rows) => `<div class="table"><table role="table" aria-label="${esc(label)}"><caption>${esc(label)}</caption><thead role="rowgroup"><tr role="row">${heads.map((h) => `<th role="columnheader" scope="col">${h}</th>`).join('')}</tr></thead>
<tbody role="rowgroup">${rows.map((cells) => `<tr role="row">${cells.map((c, i) => (i ? `<td role="cell" data-label="${esc(heads[i])}"><div>${c}</div></td>` : `<th role="rowheader" scope="row">${c}</th>`)).join('')}</tr>`).join('\n')}</tbody></table></div>`;

const layout = ({ title, description = 'Kobi evaluates the human and AI contribution history of GitHub repositories and issues certificates and badges.', body, page, current }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#F6F9FF" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0A1030" media="(prefers-color-scheme: dark)">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&display=swap">
<link rel="stylesheet" href="/style.css">
<script src="/app.js" defer></script>
</head>
<body class="${page}">
${body}
${tabs(current)}
</body>
</html>`;

const install = (url, cls = 'button') => (url ? `<a class="${cls}" href="${esc(url)}">Install GitHub App</a>` : '');

const footer = '<footer><span>Kobi · agentic safety, research integrity and knowledge work</span><span><a href="/support">Support</a> · <a href="/privacy">Privacy</a></span></footer>';

const form = ({ input = '', error }) => `<form class="lookup" action="/audit" method="get">
<label for="repo">GitHub repository</label>
<div class="lookup-row">
<input id="repo" name="repo" value="${esc(input)}" placeholder="github.com/owner/repo" required autocomplete="off" autocapitalize="none" spellcheck="false"${error ? ' aria-invalid="true" aria-describedby="repo-error"' : ''}>
<button class="button" type="submit">Generate certificate</button>
</div>
${error ? `<p class="error" id="repo-error" role="alert">${esc(error)}</p>` : ''}
<p class="hint">Public repositories do not require installation.</p>
</form>`;

const STEPS = [
  ['focus', 'Identification', 'The repository is identified by its GitHub address. Private repositories and pull request checks require the GitHub App.'],
  ['thinking', 'Collection', 'Kobi retrieves commit authors, AI trailers, signatures and pull request approvals from GitHub.'],
  ['idle', 'Evaluation', 'The score expresses the traceability of the history. The use of AI does not in itself lower the score, whereas gaps in the record do.'],
  ['happy', 'Issuance', 'Kobi issues a badge that links to the full certificate and is updated as the repository changes.']
];

const DIMENSIONS = [
  ['Cryptographic integrity', 'Has the record been altered?', 'The signature and the digest of the evidence are validated each time a certificate is verified.'],
  ['Identity', 'Whose credentials were used?', 'Kobi counts the commits that have a verified signature or a linked account, and identifies the key of the issuer.'],
  ['Contribution attribution', 'Is the contribution human, AI, mixed or unknown?', 'The result is derived from declared evidence and includes its quality, a confidence level and the possible range.'],
  ['Factual correctness', 'Is the content correct?', 'This property is not evaluated until a registered and independent evaluator signs a result.']
];

export const landingPage = ({ installUrl, input, error }) => layout({
  title: 'Kobi: contribution certificates for GitHub repositories',
  page: 'landing',
  current: '/',
  body: `${header({ installUrl, current: '/' })}
<main>
<section class="hero">
<div class="hero-copy">
<span class="tag">CONTRIBUTION CERTIFICATE</span>
<h1>Contribution certificates for GitHub repositories</h1>
<p class="lead">Kobi analyses the git history of a repository and reports the contributions of people and AI systems, together with the traceability of the supporting record.</p>
${form({ input, error })}
</div>
<div class="hero-art">
<div class="blob"></div>
${kobi('idle', 'class="float" id="mascot"')}
<div class="sample"><span class="sample-score">8.7</span><span><b>Sample certificate</b><small>Human 86% · AI 14% (declared)</small></span></div>
</div>
</section>
<section id="how">
<h2>Certification process</h2>
<ol class="cards">${STEPS.map(([face, t, b]) => `<li class="card">${kobi(face)}<h3>${t}</h3><p>${b}</p></li>`).join('')}</ol>
</section>
<section id="trust">
<h2>Properties assessed</h2>
<p class="lead">A signed certificate reports four properties separately. A result for one property does not imply a result for another.</p>
<ul class="cards">${DIMENSIONS.map(([t, q, b]) => `<li class="card"><h3>${t}</h3><p><b>${q}</b></p><p>${b}</p></li>`).join('')}</ul>
<p class="more"><a href="/services">Kobi Provenance Services: records, signatures and data model</a></p>
</section>
<section id="benchmarks">
<h2>Benchmarks</h2>
<p class="lead">Kobi defines eight benchmarks, each with its own badge. Metrics are computed from labelled cases that the repository supplies in <code>.kobi/evals.json</code>. A benchmark with fewer than ${MIN_CASES} cases is reported as not evaluated.</p>
${table('Benchmarks', ['Benchmark', 'Evaluation task', 'Metric'], BENCHMARKS.map((b) => [b.label, b.task, b.metric]))}
<p class="more"><a href="/badges">Badge lookup: appearance, metrics and interpretation</a></p>
</section>
${installUrl ? `<section class="cta"><div><h2>Pull request checks</h2><p>The GitHub App reports AI contributions on each pull request and identifies agents that modify files outside the permitted boundary. It has read access to contents and pull requests, and write access to checks only.</p></div>${install(installUrl, 'button inverse')}</section>` : ''}
</main>
${footer}`
});

export const messagePage = ({ title, body, installUrl, current }) => layout({
  title: `${title} · Kobi`,
  page: 'landing',
  body: `${header({ installUrl, current })}
<main><section class="message"><h1>${esc(title)}</h1><p class="lead">${esc(body)}</p>${form({})}</section></main>`
});

/** Numbers the sections and tables of a page, as in a specification. */
function numbered(body) {
  let section = 0, part = 0, tables = 0;
  return body.replace(/<(h[23])([^>]*)>|<caption>/g, (_, tag, attrs) => {
    if (!tag) return `<caption>Table ${++tables}. `;
    if (tag === 'h3') return `<h3${attrs}>${section}.${++part}. `;
    part = 0;
    return `<h2${attrs}>${++section}. `;
  });
}

export const article = ({ title, description, body, installUrl, current, wide = false, sections = false }) => layout({
  title: `${title} · Kobi`, description, page: 'landing', current,
  body: `${header({ installUrl, current })}
<main><article class="prose${wide ? ' wide' : ''}${sections ? ' numbered' : ''}"><h1>${title}</h1>${sections ? numbered(body) : body}</article></main>${footer}`
});

const contact = (email) => (email
  ? `<p>Enquiries may be sent to <a href="mailto:${esc(email)}">${esc(email)}</a>. An enquiry should state the address of the repository and the expected result. It should not contain access tokens or private source code.</p>`
  : '<p>The publisher can be contacted through <a href="https://github.com/whoamimi">github.com/whoamimi</a>.</p>');

export const supportPage = ({ installUrl, email }) => article({
  title: 'Support', installUrl, description: 'Support information for Kobi certificates, badges and pull request checks.',
  body: `<h2>Contact</h2>${contact(email)}
<h2>Known conditions</h2>
<h3>A badge displays "Repository not found"</h3>
<p>The repository is private, has been renamed, or is misspelt in the address. To publish the certificate of a private repository, install the app and commit <code>{"publicBadge": true}</code> as <code>.kobi/config.json</code>.</p>
<h3>A badge is out of date</h3><p>If the app is installed, a push updates the certificate within moments and the badge image within approximately 10 minutes. Otherwise, up to 10 additional minutes may be required.</p>
<h3>A file badge displays "File not listed"</h3>
<p>A certificate lists up to 12 files, in descending order of the number of commits. The field <code>documents</code> in <code>.kobi/config.json</code> determines which files are listed.</p>
<h3>A commit is attributed incorrectly</h3>
<p>Kobi evaluates commit authors and trailers such as <code>Co-authored-by</code>. AI use that is not declared is reported as human. A commit is reported as unattributed if its email address is not linked to a GitHub account.</p>
<h3>An approval or a co-author is not counted</h3>
<p>An approval is counted if a person other than the author of the commit gave it before the merge, and that person has a role in the repository or has contributed to it. A co-author of an AI commit is counted if the email address belongs to a GitHub account: either the person has made a commit in the history with the same address, or the address is the GitHub no-reply address of the account.</p>
<h3>A benchmark displays "Not evaluated"</h3><p>The repository supplies fewer than ${MIN_CASES} labelled cases for the benchmark. Cases are added in <code>.kobi/evals.json</code>. Kobi does not estimate results, and does not issue a result from a smaller number because it would say little.</p>
<h3>A pull request check has failed</h3>
<p>A commit attributed to AI modified a file that the <code>.kobi/config.json</code> of the base branch does not permit, or one of the two protected files in <code>.kobi/</code>. The check lists the commits and files concerned. A check also fails if the configuration is invalid, or if the pull request is too large to be examined in full.</p>
<h3>A check displays "Kobi could not finish this check"</h3><p>GitHub was unavailable or returned an incomplete response. To repeat the check, open it and select Re-run.</p>
<h3>Removal of the app</h3>
<p>In the GitHub settings, open Applications, then Installed GitHub Apps, and select Configure next to Kobi. Uninstalling the app ends its access immediately.</p>`
});

export const privacyPage = ({ installUrl, email, signs }) => article({
  title: 'Privacy policy', installUrl, description: 'The data that Kobi reads from GitHub, the period for which it is kept, and the parties that can access it.',
  body: `<p>Last updated 1 January 2027.</p>
<h2>Data collected</h2>
<p>Kobi reads data from a repository when a person requests its certificate or when the app is installed on it. The data consists of repository details, commit history (author names, email addresses, account names, messages, signatures and changed files), the commits and reviews of pull requests, and the files in <code>.kobi/</code>. If an AI commit names a co-author by a GitHub no-reply address, Kobi also reads the public profile of that account to verify that it exists. Kobi uses only the author and result of a review. GitHub includes code changes in commit details. Kobi uses only the file names and line counts.</p>
<h2>Purpose of processing</h2>
<p>The data is used only to produce certificates, badges and check results. Kobi does not sell data, use it for advertising, or use it to train AI models.</p>
<h2>Retention</h2>
<p>${signs ? 'This website has no database.' : 'Kobi has no database.'} Completed reports are kept for up to 24 hours in server memory and in a temporary cache operated by Vercel, the hosting provider. Reports contain commit identifiers, file names, counts and scores. They do not contain author names or email addresses. Check results are stored by GitHub in the repository concerned.</p>
${signs ? '<p>If the app is installed on a public repository, each push to the default branch also creates a signed certificate in Kobi Core, the registry operated by Kobi. The certificate is public and has no set end date. It contains commit identifiers, account names, file names, AI tool names, scores and the files in <code>.kobi/</code>. It does not contain author names, email addresses or commit messages. Private repositories are not sent to the registry.</p>\n' : ''}<p>GitHub notifies Kobi when a customer chooses, changes or cancels a plan on GitHub Marketplace. Kobi writes the GitHub account name, the plan and the type of change to its server logs, which Vercel stores for a limited time.</p>
<h2>Disclosure</h2>
<p>Certificates of public repositories are public. The provenance export of a public repository also contains the GitHub account names of commit authors, which are read from GitHub for each request and are not kept. Results for a private repository appear only in its GitHub checks, unless the repository enables a public badge.</p>
<h2>Website visitors</h2>
<p>Kobi sets no cookies and uses no analytics. The choice of light or dark mode is stored in the browser. The website is hosted by Vercel, which processes request details such as IP addresses and keeps server logs, including error messages that can name a repository. Fonts are loaded from Google, which receives the IP address of the visitor.</p>
<h2>Control of data</h2>
<p>Uninstalling the app ends its access to a repository. Questions and requests concerning data may be sent to the contact below.</p>
<h2>Contact</h2>${contact(email)}`
});

const TICK = { human: 'Human', assisted: 'AI-assisted', ai: 'AI agent', unknown: 'Unattributed' };
const meter = (label, share, range) => `<div><div class="meter-label"><span>${label}</span><span>${share === null ? 'Not enough evidence' : `Human ${span(range)} · AI ${aiSpan(range)}`}</span></div>
<div class="meter"${share === null ? ' data-empty' : ''}><i style="width:${share === null ? 0 : (share * 100).toFixed(1)}%"></i></div></div>`;

function benchmarkCard(b) {
  const value = b.state === 'evaluated' ? b.results.map((r) => `<span class="figure"><strong>${r.display}</strong><small>${r.metric}</small></span>`).join('') : `<strong class="none">${b.state === 'invalid' ? 'Invalid data' : 'Not evaluated'}</strong>`;
  const note = b.state === 'evaluated' ? `${b.source === 'commit history' ? `${b.cases} AI commit${b.cases === 1 ? '' : 's'}, from history` : `${b.cases} case${b.cases === 1 ? '' : 's'}, supplied by the repository`}${b.lowerIsBetter ? ' · lower is better' : ''}` : b.error ?? b.metric;
  return `<li class="bench"><h3>${b.label}</h3><p>${b.task}</p><div class="figures">${value}</div><p class="note">${esc(note)}</p></li>`;
}

export function certificatePage(r, { publicUrl, installUrl }) {
  const link = `${publicUrl}/c/${r.repo.fullName}`;
  const badge = `${publicUrl}/badge/${r.repo.fullName}`;
  const local = `/badge/${esc(r.repo.fullName)}`;
  const { counts, lines, window: w } = r;
  const lineCount = lines.human + lines.assisted + lines.ai + lines.unknown;
  const score = r.score === null ? 'n/a' : r.score.toFixed(1);
  const tools = Object.entries(r.tools).sort((a, b) => b[1] - a[1]);
  const flags = [
    ...r.flags.map((f) => [f.sha, f.reason]),
    ...(r.boundary?.violations ?? []).map((v) => [v.sha, `${v.tool} edited ${v.paths.slice(0, 3).join(', ')}${v.paths.length > 3 ? ` and ${v.paths.length - 3} more` : ''} outside the permitted boundary`])
  ];
  const commit = (sha) => `<a class="mono" href="${esc(r.repo.url)}/commit/${esc(sha)}">${esc(sha.slice(0, 7))}</a>`;

  return layout({
    title: `${r.repo.fullName} · Kobi certificate`,
    description: `${r.repo.fullName}: ${statusLabel(r.status)}, traceability score ${score}.`,
    page: 'certificate',
    body: `<div class="topbar"><a class="chip" href="/">New audit</a><span>${install(installUrl, 'chip')}<button class="chip bright" type="button" data-copy="${esc(link)}">Copy public link</button></span></div>
<main class="sheet"><div class="sheet-inner">
<section class="panel head">
<div class="ident"><svg viewBox="0 0 128 118" width="92" height="85" aria-hidden="true">${mascot(true)}</svg><div><b>Kobi</b><span class="lab">CERTIFICATE</span></div></div>
<div class="number"><span class="lab">CERTIFICATE NO.</span><span class="mono">${esc(r.certificate)}</span></div>
<div class="summary">
<div><span class="lab">DECLARED HUMAN SHARE</span><span class="big">${r.humanShare === null ? 'n/a' : span(r.humanShareRange)}</span></div>
<div class="meters">${meter('BY COMMITS', r.humanShare, r.humanShareRange)}${meter('BY LINES CHANGED', r.lineHumanShare, humanShareRange(lines))}</div>
</div>
</section>
<section class="panel">
<span class="lab">REPOSITORY</span>
<h1><a href="${esc(r.repo.url)}">${esc(r.repo.fullName)}</a></h1>
<span class="mono soft">branch ${esc(r.repo.branch)}${r.repo.head ? ` · HEAD ${esc(r.repo.head.slice(0, 7))}` : ''} · issued ${formatDate(r.issuedAt)}</span>
<span class="mono soft">${w.truncated ? `latest ${w.commits} commits` : `${w.commits} commits`} · ${lineCount.toLocaleString('en-US')} lines from ${w.sampled} sampled commits</span>
</section>
<section class="panel score">
<svg viewBox="0 0 200 200" width="132" height="132" role="img" aria-label="Traceability score ${score}${r.score === null ? '' : ' out of 10'}"><circle cx="100" cy="100" r="90" fill="none" stroke="rgba(242,246,255,.7)" stroke-width="3" stroke-dasharray="2 26.6"/><circle cx="100" cy="100" r="70" fill="none" stroke="rgba(242,246,255,.25)" stroke-width="14"/>${r.score ? `<circle cx="100" cy="100" r="70" fill="none" stroke="#F2F6FF" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="${r.score * 10} 100" transform="rotate(-90 100 100)"/>` : ''}<text x="100" y="110" text-anchor="middle" class="mono" font-weight="700" font-size="48" fill="#F2F6FF">${score}</text>${r.score === null ? '' : '<text x="100" y="132" text-anchor="middle" class="mono" font-size="12" fill="#C4D6FF">OF 10.0</text>'}</svg>
<div><span class="stamp">${statusLabel(r.status).toUpperCase()}</span><b>Confidence: ${r.confidence}</b><p class="soft">The score expresses the traceability of the history. It does not measure the proportion of human work or the quality of the content.</p></div>
<ul class="signals">${r.signals.map((s) => `<li><span>${s.label}</span><span class="mono">${s.value === null ? 'n/a' : percent(s.value)}</span><small>${s.detail} · weight ${s.weight}</small></li>`).join('')}</ul>
</section>
<section class="panel">
<span class="lab">COMMITS BY ORIGIN</span>
<dl class="counts">${[['Human', counts.human], ['AI-assisted', counts.assisted], ['AI agent', counts.ai], ['Unattributed', counts.unknown], ['Automation', counts.automation]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
${tools.length ? `<p class="soft">AI tools declared: ${tools.map(([t, n]) => `${esc(t)} (${n})`).join(', ')}</p>` : ''}
<p class="soft">Each AI-assisted commit is counted as half human and half AI. Kobi evaluates declared evidence. AI use that is not declared is reported as human. Where a share is a range, the lower figure assumes that every unattributed commit was made by AI, and the higher figure that every one was made by a person.</p>
</section>
${r.files.length ? `<section class="outline"><span class="lab">FILES</span>
<p class="legend">${Object.entries(TICK).map(([k, v]) => `<span><i class="tick ${k}"></i>${v}</span>`).join('')}<span>oldest to newest</span></p>
<ul>${r.files.map((f) => `<li><span class="mono path">${esc(f.path)}</span><span class="ticks" role="img" aria-label="${f.commits} commits">${f.ticks.map((k) => `<i class="tick ${k}" title="${TICK[k]}"></i>`).join('')}</span><span class="mono soft">${f.humanShare === null ? 'Unattributed' : `H ${span(f.humanShareRange)} · A ${aiSpan(f.humanShareRange)}`}</span></li>`).join('')}</ul></section>` : ''}
${flags.length || r.configError ? `<section class="outline"><span class="lab">FLAGS</span><ul>${r.configError ? `<li>.kobi/config.json was ignored: ${esc(r.configError)}</li>` : ''}${flags.slice(0, 20).map(([sha, why]) => `<li>${commit(sha)}<span class="path">${esc(why)}</span></li>`).join('')}</ul>${flags.length > 20 ? `<p class="soft">and ${flags.length - 20} more</p>` : ''}</section>` : ''}
<section class="panel"><span class="lab">BENCHMARKS</span><ul class="benches">${r.benchmarks.map(benchmarkCard).join('')}</ul></section>
<section class="panel" id="embed" data-badge="${esc(badge)}" data-link="${esc(link)}">
<span class="lab">EMBED</span>
<div class="preview"><img src="${local}.svg" alt="Badge preview" height="20"></div>
<div class="controls">
<label>Badge<select id="embed-badge"><optgroup label="Contribution"><option value="">Score and human share</option><option value="?show=score">Score only</option><option value="?show=human">Human share only</option></optgroup><optgroup label="Benchmarks">${r.benchmarks.map((b) => `<option value="/${b.id}">${b.label}</option>`).join('')}</optgroup>${r.files.length ? `<optgroup label="One file">${r.files.map((f) => `<option value="?file=${esc(encodeURIComponent(f.path))}">${esc(f.path)}</option>`).join('')}</optgroup>` : ''}</select></label>
<label>Theme<select id="embed-theme"><option value="">Light</option><option value="dark">Dark</option></select></label>
<label>Format<select id="embed-format"><option value="md">Markdown</option><option value="html">HTML</option></select></label>
</div>
<code id="snippet">[![Kobi certificate](${esc(badge)}.svg)](${esc(link)})</code>
<button class="chip gold" type="button" id="copy-snippet">Copy embed code</button>
</section>
<p class="hash mono soft">evidence sha256:${r.hash.slice(0, 16)}… · <a href="/api/audit/${esc(r.repo.fullName)}">JSON</a> · <a href="/api/prov/${esc(r.repo.fullName)}">PROV</a></p>
</div></main>`
  });
}
