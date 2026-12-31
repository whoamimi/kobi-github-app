import { BENCHMARKS } from './benchmarks.js';
import { esc, formatDate, mascot, percent, aiPercent } from './badge.js';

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
export const table = (label, heads, rows) => `<div class="table"><table role="table" aria-label="${esc(label)}"><thead role="rowgroup"><tr role="row">${heads.map((h) => `<th role="columnheader" scope="col">${h}</th>`).join('')}</tr></thead>
<tbody role="rowgroup">${rows.map((cells) => `<tr role="row">${cells.map((c, i) => (i ? `<td role="cell" data-label="${esc(heads[i])}"><div>${c}</div></td>` : `<th role="rowheader" scope="row">${c}</th>`)).join('')}</tr>`).join('\n')}</tbody></table></div>`;

const layout = ({ title, description = 'Kobi scores and badges the human and AI contribution history of a GitHub repository.', body, page, current }) => `<!doctype html>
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
<p class="hint">No installation needed for public repositories.</p>
</form>`;

const STEPS = [
  ['focus', 'Paste a repository', 'Any public GitHub URL works. Install the app for pull request checks and private repositories.'],
  ['thinking', 'Kobi reads the history', 'Commit authors, AI trailers, signatures and merge records, straight from GitHub.'],
  ['idle', 'Scores the evidence', 'The score rates how traceable the history is. Using AI does not in itself lower it; leaving gaps does.'],
  ['happy', 'Issues a badge', 'Embed it in a README. It links to the full certificate and refreshes as the repository changes.']
];

const DIMENSIONS = [
  ['Cryptographic integrity', 'Is it unaltered?', 'The signature and the digest of the evidence are checked each time a certificate is verified.'],
  ['Identity', 'Whose credentials were used?', 'Kobi counts commits with a verified signature or a linked account, and names the key of the issuer.'],
  ['Contribution attribution', 'Human, AI, mixed or unknown?', 'Read from declared evidence, with its quality, a confidence level and the possible range.'],
  ['Factual correctness', 'Is the content right?', 'Not evaluated, until a registered and independent evaluator signs a result.']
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
<h1>A blueprint certificate for every repository.</h1>
<p class="lead">Kobi reads a repository's git history and shows what people wrote, what AI wrote, and how well the record backs that up.</p>
${form({ input, error })}
</div>
<div class="hero-art">
<div class="blob"></div>
${kobi('idle', 'class="float" id="mascot"')}
<div class="sample"><span class="sample-score">8.7</span><span><b>Sample certificate</b><small>Human 86% · AI 14%</small></span></div>
</div>
</section>
<section id="how">
<h2>Four steps, zero extra writing.</h2>
<ol class="cards">${STEPS.map(([face, t, b]) => `<li class="card">${kobi(face)}<h3>${t}</h3><p>${b}</p></li>`).join('')}</ol>
</section>
<section id="trust">
<h2>Four questions, kept apart.</h2>
<p class="lead">A good answer to one is not an answer to another, so a signed certificate reports each on its own.</p>
<ul class="cards">${DIMENSIONS.map(([t, q, b]) => `<li class="card"><h3>${t}</h3><p><b>${q}</b></p><p>${b}</p></li>`).join('')}</ul>
<p class="more"><a href="/services">See what Kobi Provenance Services records and signs</a></p>
</section>
<section id="benchmarks">
<h2>Eight benchmarks, one badge each.</h2>
<p class="lead">Add labelled cases to <code>.kobi/evals.json</code> and Kobi computes the metric. Without cases, the badge says so.</p>
${table('Benchmarks', ['Benchmark', 'Evaluation task', 'Metric'], BENCHMARKS.map((b) => [b.label, b.task, b.metric]))}
<p class="more"><a href="/badges">See every badge and what it measures</a></p>
</section>
${installUrl ? `<section class="cta"><div><h2>Check every pull request.</h2><p>The app reports AI contributions on each pull request and flags agents that edit outside their permitted files. It reads contents and pull requests, and writes only check results.</p></div>${install(installUrl, 'button inverse')}</section>` : ''}
</main>
${footer}`
});

export const messagePage = ({ title, body, installUrl, current }) => layout({
  title: `${title} · Kobi`,
  page: 'landing',
  body: `${header({ installUrl, current })}
<main><section class="message"><h1>${esc(title)}</h1><p class="lead">${esc(body)}</p>${form({})}</section></main>`
});

export const article = ({ title, description, body, installUrl, current, wide = false }) => layout({
  title: `${title} · Kobi`, description, page: 'landing', current,
  body: `${header({ installUrl, current })}
<main><article class="prose${wide ? ' wide' : ''}"><h1>${title}</h1>${body}</article></main>${footer}`
});

const contact = (email) => (email
  ? `<p>Email <a href="mailto:${esc(email)}">${esc(email)}</a> with the repository address and what you expected to see. Please do not send tokens or private code.</p>`
  : '<p>Contact the publisher through <a href="https://github.com/whoamimi">github.com/whoamimi</a>.</p>');

export const supportPage = ({ installUrl, email }) => article({
  title: 'Support', installUrl, description: 'Help with Kobi certificates, badges and pull request checks.',
  body: `<h2>Contact</h2>${contact(email)}
<h2>Common questions</h2>
<h3>My badge says "Repository not found"</h3>
<p>The repository is private, renamed or misspelt. To publish the certificate of a private repository, install the app and commit <code>{"publicBadge": true}</code> as <code>.kobi/config.json</code>.</p>
<h3>My badge is out of date</h3><p>With the app installed, a push updates the certificate within moments and the badge image within about 10 minutes. Without it, allow up to 10 minutes more.</p>
<h3>A file badge says "File not listed"</h3>
<p>The certificate lists up to 12 files, those with the most commits first. To choose them, set <code>documents</code> in <code>.kobi/config.json</code>.</p>
<h3>A commit is attributed to the wrong side</h3>
<p>Kobi reads commit authors and trailers such as <code>Co-authored-by</code>. AI use that nobody recorded appears as human, and commits whose email is not linked to a GitHub account are left unattributed.</p>
<h3>A benchmark says "Not evaluated"</h3><p>Add labelled cases for it to <code>.kobi/evals.json</code>. Kobi never estimates a result.</p>
<h3>A pull request check failed</h3>
<p>An AI commit changed a file that the base branch's <code>.kobi/config.json</code> does not permit, or one of the two protected files in <code>.kobi/</code>. The check lists the commits and files. It also fails when the configuration is invalid, or when the pull request is too large to check in full.</p>
<h3>A check says "Kobi could not finish this check"</h3><p>GitHub was unavailable or did not return everything Kobi needed. Open the check and choose Re-run.</p>
<h3>How do I uninstall Kobi?</h3>
<p>Open your GitHub settings, choose Applications, then Installed GitHub Apps, and select Configure next to Kobi. Uninstalling ends its access at once.</p>`
});

export const privacyPage = ({ installUrl, email, signs }) => article({
  title: 'Privacy policy', installUrl, description: 'What Kobi reads from GitHub, how long it keeps it, and who can see it.',
  body: `<p>Last updated 31 December 2026.</p>
<h2>What Kobi reads</h2>
<p>For a repository that someone looks up, or where the app is installed, Kobi reads repository details, commit history (author names, email addresses, account names, messages, signatures and changed files), pull request commits, and the files in <code>.kobi/</code>. GitHub includes code changes in commit details; Kobi uses only file names and line counts.</p>
<h2>How it is used</h2>
<p>Only to produce certificates, badges and check results. Kobi does not sell data, use it for advertising, or train AI models with it.</p>
<h2>What is kept</h2>
<p>${signs ? 'This website has no database.' : 'Kobi has no database.'} Finished reports are kept for up to 24 hours, in server memory and in a temporary cache run by Vercel, the hosting provider. They contain commit identifiers, file names, counts and scores, but no author names or email addresses. Check results are stored by GitHub in your repository.</p>
${signs ? '<p>When the app is installed on a public repository, each push to the default branch also creates a signed certificate in Kobi Core, the registry that Kobi runs. It is public and has no set end date. It holds commit identifiers, account names, file names, AI tool names, scores and the files in <code>.kobi/</code>, but no author names, email addresses or commit messages. Private repositories are not sent to the registry.</p>\n' : ''}<p>When you choose, change or cancel a plan on GitHub Marketplace, GitHub tells Kobi. Kobi writes your GitHub account name, the plan and the type of change to its server logs, which Vercel stores for a limited time.</p>
<h2>Who can see it</h2>
<p>Certificates of public repositories are public. Their provenance export also shows the GitHub account names of commit authors, which are read from GitHub each time and not kept. Results for a private repository appear only in its GitHub checks, unless the repository opts in to a public badge.</p>
<h2>Website visitors</h2>
<p>Kobi sets no cookies and uses no analytics. Your browser stores your light or dark mode choice. The site is hosted by Vercel, which processes request details such as IP addresses and keeps server logs, including error messages that can name a repository. Fonts load from Google, which receives your IP address.</p>
<h2>Your choices</h2>
<p>Uninstalling the app ends its access. For questions or requests about your data, use the contact below.</p>
<h2>Contact</h2>${contact(email)}`
});

const TICK = { human: 'Human', assisted: 'AI-assisted', ai: 'AI agent', unknown: 'Unattributed' };
const meter = (label, share) => `<div><div class="meter-label"><span>${label}</span><span>${share === null ? 'Not enough evidence' : `Human ${percent(share)} · AI ${aiPercent(share)}`}</span></div>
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
    description: `${r.repo.fullName}: ${r.status}, reliability ${score}.`,
    page: 'certificate',
    body: `<div class="topbar"><a class="chip" href="/">New audit</a><span>${install(installUrl, 'chip')}<button class="chip bright" type="button" data-copy="${esc(link)}">Copy public link</button></span></div>
<main class="sheet"><div class="sheet-inner">
<section class="panel head">
<div class="ident"><svg viewBox="0 0 128 118" width="92" height="85" aria-hidden="true">${mascot(true)}</svg><div><b>Kobi</b><span class="lab">CERTIFICATE</span></div></div>
<div class="number"><span class="lab">CERTIFICATE NO.</span><span class="mono">${esc(r.certificate)}</span></div>
<div class="summary">
<div><span class="lab">HUMAN CONTRIBUTION</span><span class="big">${r.humanShare === null ? 'n/a' : percent(r.humanShare)}</span></div>
<div class="meters">${meter('BY COMMITS', r.humanShare)}${meter('BY LINES CHANGED', r.lineHumanShare)}</div>
</div>
</section>
<section class="panel">
<span class="lab">REPOSITORY</span>
<h1><a href="${esc(r.repo.url)}">${esc(r.repo.fullName)}</a></h1>
<span class="mono soft">branch ${esc(r.repo.branch)}${r.repo.head ? ` · HEAD ${esc(r.repo.head.slice(0, 7))}` : ''} · issued ${formatDate(r.issuedAt)}</span>
<span class="mono soft">${w.truncated ? `latest ${w.commits} commits` : `${w.commits} commits`} · ${lineCount.toLocaleString('en-US')} lines from ${w.sampled} sampled commits</span>
</section>
<section class="panel score">
<svg viewBox="0 0 200 200" width="132" height="132" role="img" aria-label="Reliability ${score}${r.score === null ? '' : ' out of 10'}"><circle cx="100" cy="100" r="90" fill="none" stroke="rgba(242,246,255,.7)" stroke-width="3" stroke-dasharray="2 26.6"/><circle cx="100" cy="100" r="70" fill="none" stroke="rgba(242,246,255,.25)" stroke-width="14"/>${r.score ? `<circle cx="100" cy="100" r="70" fill="none" stroke="#F2F6FF" stroke-width="14" stroke-linecap="round" pathLength="100" stroke-dasharray="${r.score * 10} 100" transform="rotate(-90 100 100)"/>` : ''}<text x="100" y="110" text-anchor="middle" class="mono" font-weight="700" font-size="48" fill="#F2F6FF">${score}</text>${r.score === null ? '' : '<text x="100" y="132" text-anchor="middle" class="mono" font-size="12" fill="#C4D6FF">OF 10.0</text>'}</svg>
<div><span class="stamp">${r.status.toUpperCase()}</span><b>Confidence: ${r.confidence}</b><p class="soft">The score rates how traceable the history is, not how human it is.</p></div>
<ul class="signals">${r.signals.map((s) => `<li><span>${s.label}</span><span class="mono">${s.value === null ? 'n/a' : percent(s.value)}</span><small>${s.detail} · weight ${s.weight}</small></li>`).join('')}</ul>
</section>
<section class="panel">
<span class="lab">WHO MADE THE COMMITS</span>
<dl class="counts">${[['Human', counts.human], ['AI-assisted', counts.assisted], ['AI agent', counts.ai], ['Unattributed', counts.unknown], ['Automation', counts.automation]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
${tools.length ? `<p class="soft">AI tools declared: ${tools.map(([t, n]) => `${esc(t)} (${n})`).join(', ')}</p>` : ''}
<p class="soft">AI-assisted commits count half to each side. Kobi reads declared evidence, so AI use that nobody recorded appears as human.</p>
</section>
${r.files.length ? `<section class="outline"><span class="lab">FILES</span>
<p class="legend">${Object.entries(TICK).map(([k, v]) => `<span><i class="tick ${k}"></i>${v}</span>`).join('')}<span>oldest to newest</span></p>
<ul>${r.files.map((f) => `<li><span class="mono path">${esc(f.path)}</span><span class="ticks" role="img" aria-label="${f.commits} commits">${f.ticks.map((k) => `<i class="tick ${k}" title="${TICK[k]}"></i>`).join('')}</span><span class="mono soft">${f.humanShare === null ? 'Unattributed' : `H ${percent(f.humanShare)} · A ${aiPercent(f.humanShare)}`}</span></li>`).join('')}</ul></section>` : ''}
${flags.length || r.configError ? `<section class="outline"><span class="lab">FLAGS</span><ul>${r.configError ? `<li>.kobi/config.json was ignored: ${esc(r.configError)}</li>` : ''}${flags.slice(0, 20).map(([sha, why]) => `<li>${commit(sha)}<span class="path">${esc(why)}</span></li>`).join('')}</ul>${flags.length > 20 ? `<p class="soft">and ${flags.length - 20} more</p>` : ''}</section>` : ''}
<section class="panel"><span class="lab">BENCHMARKS</span><ul class="benches">${r.benchmarks.map(benchmarkCard).join('')}</ul></section>
<section class="panel" id="embed" data-badge="${esc(badge)}" data-link="${esc(link)}">
<span class="lab">EMBED</span>
<div class="preview"><img src="${local}.svg" alt="Badge preview" height="65"></div>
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
