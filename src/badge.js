// SVG badges. GitHub serves these through an image proxy, so they must be fully
// self-contained: no web fonts, scripts or external references.

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const percent = (v) => `${Math.round(v * 100)}%`;
// The remainder of the rounded human figure, so that the two always add up to 100.
export const aiPercent = (humanShare) => `${100 - Math.round(humanShare * 100)}%`;
export const formatDate = (iso) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));

export const THEMES = {
  blueprint: { bg: '#FFFFFF', fg: '#0B1230', mute: '#46527A', line: '#1752C9' },
  dark: { bg: '#0F1B46', fg: '#F2F5FF', mute: '#A9B6E0', line: '#4D86FF' },
  warn: { bg: '#FFD84D', fg: '#081028', mute: '#3A2D00', line: '#081028' },
  draft: { bg: '#1752C9', fg: '#F2F6FF', mute: '#D6E2FF', line: '#C4D6FF' }
};
const MONO = "'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const HEIGHT = 65;

const LOBES = [[50, 26], [74.7, 44], [65.3, 73], [34.7, 73], [25.3, 44]];
const lobes = LOBES.map(([x, y], i) => `<circle class="lobe" style="animation-delay:${-0.8 * i}s" cx="${x}" cy="${y}" r="21"/>`).join('') + '<circle cx="50" cy="52" r="26"/>';
const eyes = (color, width) => `<g class="look"><g class="blink" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"><path d="M41 46Q38 52 41 58"/><path d="M59 46Q62 52 59 58"/></g></g>`;
const cap = '<g class="cap"><g transform="translate(62 24) rotate(14) scale(1.4)"><path d="M-13 3V14Q0 21 13 14V3Z" fill="#081028"/><path d="M-25 0L0-9 25 0 0 9Z" fill="#081028" stroke="#081028" stroke-width="2" stroke-linejoin="round"/><path d="M0 0L21 2" stroke="#FFD84D" stroke-width="1.4" stroke-linecap="round"/><circle r="1.9" fill="#FFD84D"/><g transform="translate(21 2) rotate(-20)"><g class="tassel"><path d="M0 0V14" stroke="#FFD84D" stroke-width="2" stroke-linecap="round"/><path d="M0 12Q-3 16.5 0 21 3 16.5 0 12Z" fill="#FFD84D"/></g></g></g></g>';

/** The mascot in a 128x118 box: plain blue, or white with a graduation cap. */
export const mascot = (withCap) => withCap
  ? `<g transform="translate(2 18)"><g fill="none" stroke="#081028" stroke-width="8">${lobes}</g><g fill="#F2F6FF">${lobes}</g>${eyes('#081028', 4)}</g>${cap}`
  : `<defs><linearGradient id="kobi" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop stop-color="#2A8BFF"/><stop offset="1" stop-color="#0236E6"/></linearGradient></defs><g transform="translate(2 18)"><g fill="url(#kobi)">${lobes}</g>${eyes('#fff', 5)}</g>`;

const STYLE = `text{font-family:${MONO}}.lobe,.blink{transform-box:fill-box;transform-origin:center}.lobe{animation:p 4.2s ease-in-out infinite}.blink{animation:b 4.6s ease-in-out infinite}.look{animation:l 7.5s ease-in-out infinite}.tassel{animation:s 2.6s ease-in-out infinite}@keyframes p{50%{transform:scale(1.08)}}@keyframes b{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}@keyframes l{0%,35%,100%{transform:none}45%,60%{transform:translateX(3px)}72%,88%{transform:translateX(-3px)}}@keyframes s{0%,100%{transform:rotate(-14deg)}50%{transform:rotate(14deg)}}@media(prefers-reduced-motion:reduce){.lobe,.blink,.look,.tassel{animation:none}}`;

// textLength pins each run to its box, so fallback fonts cannot overflow the pill.
function text(value, x, y, size, color, { weight = 700, spacing = 0 } = {}) {
  const width = value.length * (size * 0.6 + spacing);
  return { width, svg: `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" textLength="${width.toFixed(1)}">${esc(value)}</text>` };
}

export function pill({ theme: t, eyebrow, caption, value, share, withCap, label }) {
  const parts = [];
  let x = 66;
  if (eyebrow) {
    const a = text(eyebrow.toUpperCase(), x, 29, 10, t.mute, { spacing: 1.2 });
    const b = text(caption, x, 44, 10, t.fg);
    parts.push(a.svg, b.svg);
    x += Math.max(a.width, b.width) + 12;
  }
  if (value) {
    if (eyebrow) { parts.push(`<path d="M${x} 18.5v28" stroke="${t.line}" stroke-width="1.5" opacity=".6"/>`); x += 13; }
    const v = text(value, x, 41, 24, t.fg);
    parts.push(v.svg);
    x += v.width + 12;
  }
  if (share !== undefined) {
    const fill = share === null ? 0 : Math.max(0, Math.min(1, share)) * 64;
    parts.push(
      `<defs><clipPath id="m"><rect x="${x}" y="19" width="64" height="10" rx="5"/></clipPath><pattern id="h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M1 0V5" stroke="${t.line}" stroke-width="2" opacity=".6"/></pattern></defs>`,
      `<g clip-path="url(#m)"><rect x="${x}" y="19" width="64" height="10" fill="url(#h)"/><rect x="${x}" y="19" width="${fill.toFixed(1)}" height="10" fill="${t.line}"/></g><rect x="${x + 0.75}" y="19.75" width="62.5" height="8.5" rx="4.25" fill="none" stroke="${t.fg}" stroke-width="1.5"/>`,
      text(share === null ? 'no data' : `${percent(share)} human`, x, 44, 10.5, t.mute, { weight: 500 }).svg);
    x += 76;
  }
  const width = Math.ceil(x + 13);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><style>${STYLE}</style><rect width="${width}" height="${HEIGHT}" rx="${HEIGHT / 2}" fill="${t.bg}"/><rect x="4.75" y="4.75" width="${width - 9.5}" height="${HEIGHT - 9.5}" rx="${(HEIGHT - 9.5) / 2}" fill="none" stroke="${t.line}" stroke-width="1.5" stroke-dasharray="5 4"/><svg x="13" y="12" width="44" height="41" viewBox="0 0 128 118">${mascot(withCap)}</svg>${parts.join('')}</svg>`;
}

/** @param show full | score | human */
export function reportBadge(report, { theme = 'blueprint', show = 'full' } = {}) {
  const certified = report.status === 'Certified';
  const t = certified ? THEMES[theme] ?? THEMES.blueprint : report.status === 'Needs review' ? THEMES.warn : THEMES.draft;
  const score = report.score === null ? 'n/a' : report.score.toFixed(1);
  const share = report.humanShare;
  return pill({
    theme: t,
    withCap: !certified,
    eyebrow: show === 'full' && (certified ? 'Kobi certified' : report.status),
    caption: `Issued ${formatDate(report.issuedAt)}`,
    value: show !== 'human' && score,
    share: show !== 'score' ? share : undefined,
    label: `Kobi: ${report.status}. Reliability ${score}${report.score === null ? '' : ' of 10'}. ${share === null ? 'Contribution split unknown' : `${percent(share)} human, ${aiPercent(share)} AI`}.`
  });
}

const short = (name, max) => { const c = [...name]; return c.length > max ? `${c.slice(0, max - 1).join('')}…` : name; };

/** One file of a report, such as a blog post kept in the repository. */
export function fileBadge(report, path, { theme = 'blueprint' } = {}) {
  const file = report.files.find((f) => f.path === path);
  if (!file) return messageBadge('File not listed', 'See the files on the certificate');
  const share = file.humanShare;
  return pill({
    theme: THEMES[theme] ?? THEMES.blueprint, eyebrow: 'File record', caption: short(path.split('/').at(-1), 32), share,
    label: `Kobi file record: ${path}, ${file.commits} commit${file.commits === 1 ? '' : 's'} read. ${share === null ? 'Contribution split unknown' : `${percent(share)} human, ${aiPercent(share)} AI`}.`
  });
}

export function benchmarkBadge(b, { theme = 'blueprint' } = {}) {
  const evaluated = b.state === 'evaluated';
  const value = evaluated ? b.results.map((r) => r.display).join(' · ') : '';
  const caption = evaluated
    ? `${b.results.map((r) => r.metric).join(' · ')} · n=${b.cases}${b.source === 'repository cases' ? ' · self-reported' : ''}`
    : b.state === 'invalid' ? 'Invalid evaluation data' : 'Not evaluated';
  return pill({
    theme: evaluated ? THEMES[theme] ?? THEMES.blueprint : THEMES.draft,
    withCap: !evaluated, eyebrow: b.label, caption, value,
    label: `Kobi ${b.label}: ${evaluated ? `${b.results.map((r) => `${r.metric} ${r.display}`).join(', ')}, ${b.cases} cases, from ${b.source}` : caption}`
  });
}

export const messageBadge = (title, caption) =>
  pill({ theme: THEMES.draft, withCap: true, eyebrow: title, caption, label: `Kobi: ${title}. ${caption}` });
