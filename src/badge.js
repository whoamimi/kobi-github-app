// SVG badges, generated the way badgen.net does it: one string, with the width of the text added up from a table of
// Verdana's characters, so nothing has to be rendered to know how wide a badge is. The layout is badgen's too (a label,
// then a value, 20px high), in the shape of a pill. GitHub serves badges through an image proxy, so they must be fully
// self-contained: no web fonts, scripts or external references.
import { WIDTHS } from './verdana.js';

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const percent = (v) => `${Math.round(v * 100)}%`;
// The remainder of the rounded human figure, so that the two always add up to 100.
export const aiPercent = (humanShare) => `${100 - Math.round(humanShare * 100)}%`;
/** A range from humanShareRange(), such as 86-92%. It is one figure when every commit is attributed. */
const range = (from, to) => (from === to ? to : `${parseInt(from)}-${to}`);
export const span = ({ low, high }) => range(percent(low), percent(high));
export const aiSpan = ({ low, high }) => range(aiPercent(high), aiPercent(low));
/** "Certified" is the name of this result in data. In words it claims too much: the score rates a record, not a work. */
export const statusLabel = (status) => (status === 'Certified' ? 'Traceable' : status);
export const formatDate = (iso) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));

// `label` and `value` are the backgrounds of the two parts, `ink` and `light` the text on them.
export const THEMES = {
  blueprint: { label: '#FFFFFF', ink: '#0B1230', value: '#1752C9', light: '#FFFFFF', line: '#1752C9' },
  dark: { label: '#0F1B46', ink: '#F2F5FF', value: '#1752C9', light: '#FFFFFF', line: '#4D86FF' },
  warn: { label: '#FFD84D', ink: '#081028', value: '#081028', light: '#FFD84D', line: '#081028' },
  draft: { label: '#1752C9', ink: '#F2F6FF', value: '#0F1B46', light: '#F2F6FF', line: '#0F1B46' }
};

/** The default size in pixels, and the largest: a badge is never wider than this unless its address asks for a scale. */
export const HEIGHT = 20;
export const MAX_WIDTH = 420;
const MAX_LABEL = 200;
const SCALES = [0.5, 3];

const LOBES = [[50, 26], [74.7, 44], [65.3, 73], [34.7, 73], [25.3, 44]];
const lobes = LOBES.map(([x, y], i) => `<circle class="lobe" style="animation-delay:${-0.8 * i}s" cx="${x}" cy="${y}" r="21"/>`).join('') + '<circle cx="50" cy="52" r="26"/>';
const cap = '<g class="cap"><g transform="translate(62 24) rotate(14) scale(1.4)"><path d="M-13 3V14Q0 21 13 14V3Z" fill="#081028"/><path d="M-25 0L0-9 25 0 0 9Z" fill="#081028" stroke="#081028" stroke-width="2" stroke-linejoin="round"/><path d="M0 0L21 2" stroke="#FFD84D" stroke-width="1.4" stroke-linecap="round"/><circle r="1.9" fill="#FFD84D"/><g transform="translate(21 2) rotate(-20)"><g class="tassel"><path d="M0 0V14" stroke="#FFD84D" stroke-width="2" stroke-linecap="round"/><path d="M0 12Q-3 16.5 0 21 3 16.5 0 12Z" fill="#FFD84D"/></g></g></g></g>';

/** The large mascot of the certificate page in a 128x118 box: white, with a graduation cap. */
export const mascot = () => `<g transform="translate(2 18)"><g fill="none" stroke="#081028" stroke-width="8">${lobes}</g><g fill="#F2F6FF">${lobes}</g><g class="look"><g class="blink" fill="none" stroke="#081028" stroke-width="4" stroke-linecap="round"><path d="M41 46Q38 52 41 58"/><path d="M59 46Q62 52 59 58"/></g></g></g>${cap}`;

// The avatar of a badge, drawn from the brand's pictures without the space and the white around them. The flower is 100
// wide and 96 high, and its middle is at 0, 0 with or without the cap, so the cap never moves it.
const eyes = '<g class="blink" fill="none" stroke-width="7" stroke-linecap="round"><path d="M-14-7.5Q-4 2.4-14 12.3"/><path d="M14-7.5Q4 2.4 14 12.3"/></g>';
const SOLID = `<linearGradient id="k" x2="0" y2="1"><stop stop-color="#1A85F9"/><stop offset=".4" stop-color="#0552F8"/><stop offset="1" stop-color="#013DEC"/></linearGradient><path fill="url(#k)" d="M-23.2-28.7A23.6 23.6 0 0 1 23.2-28.7 23.6 23.6 0 0 1 37.9 15.3 23.6 23.6 0 0 1 0 41.7 23.6 23.6 0 0 1-37.9 15.3 23.6 23.6 0 0 1-23.2-28.7Z"/><g stroke="#fff">${eyes}</g>`;
const OUTLINE = `<path fill="none" stroke-width="9" stroke-linejoin="round" d="M-19-22.9A19.1 19.1 0 1 1 19-22.9 19.1 19.1 0 1 1 31.5 13.1 19.1 19.1 0 1 1 0 34.7 19.1 19.1 0 1 1-31.5 13.1 19.1 19.1 0 1 1-19-22.9Z"/>${eyes}`;
/** `gap` is the colour behind the cap, which shows between its parts. */
const capOn = (gap) => `<g class="cap" stroke-linejoin="round"><path stroke-width="1" d="M12.3-48.4 25.5-36.6 41.8-34.1 39.5-28.5Q31-33 22-32L13-38Z"/><path stroke="${gap}" stroke-width="9" d="M6-58 34.5-56 53-37 26.3-39.5Z"/><path stroke-width="3" d="M6-58 34.5-56 53-37 26.3-39.5Z"/><path fill="none" stroke="${gap}" stroke-width="3" stroke-linecap="round" d="M30.7-47.9Q39-43 41-38"/><path fill="none" stroke-width="3" d="M50.5-37V-29"/><ellipse cx="50" cy="-26" rx="2.8" ry="4.5" stroke="none"/></g>`;

const STYLE = '.blink{transform-box:fill-box;transform-origin:center;animation:b 4.6s ease-in-out infinite}@keyframes b{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}@media(prefers-reduced-motion:reduce){.blink{animation:none}}';

const measure = (chars) => chars.reduce((sum, c) => sum + (WIDTHS[c.charCodeAt()] ?? WIDTHS[64]), 0);

/** Shortens text that is wider than `max`, and measures it. All lengths are in tenths of a pixel, as in badgen. */
function fit(value, max) {
  let chars = [...value];
  if (measure(chars) > max) {
    while (chars.length && measure([...chars, '…']) > max) chars.pop();
    chars = [...chars, '…'];
  }
  return { text: chars.join(''), width: measure(chars) };
}

/**
 * The avatar is in the middle of the pill's round end. The label is in the middle between it and the value, and the value
 * in the middle of its part. Capitals and digits are 80 high, so a baseline at 140 puts them level with the avatar.
 * @param title the full statement, for screen readers and as a tooltip. The pill itself only has room for the result.
 */
export function pill({ theme: t, label, value, title, withCap = false }) {
  const a = fit(label, MAX_LABEL * 10);
  const b = fit(value, MAX_WIDTH * 10 - a.width - 396);
  const split = a.width + 266;
  const width = Math.ceil((split + b.width + 130) / 10) * 10;
  const text = (x, part, color) => `<text x="${x}" y="140" textLength="${part.width}" fill="${color}">${esc(part.text)}</text>`;
  const avatar = t === THEMES.blueprint && !withCap ? SOLID : `<g fill="${t.ink}" stroke="${t.ink}">${OUTLINE}${withCap ? capOn(t.label) : ''}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width / 10}" height="${HEIGHT}" viewBox="0 0 ${width} 200" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${STYLE}</style><clipPath id="p"><rect width="${width}" height="200" rx="100"/></clipPath><g clip-path="url(#p)"><rect width="${split}" height="200" fill="${t.label}"/><rect x="${split}" width="${width - split}" height="200" fill="${t.value}"/></g><rect x="5" y="5" width="${width - 10}" height="190" rx="95" fill="none" stroke="${t.line}" stroke-width="10"/><g transform="translate(100 100)scale(1.32)">${avatar}</g><g font-family="Verdana,DejaVu Sans,sans-serif" font-size="110">${text(216, a, t.ink)}${text((width + split - b.width) / 2, b, t.light)}</g></svg>`;
}

/** The badge at `scale` times its default size (0.5 to 3), as in badgen. Only the outer size changes, so it stays sharp. */
export function scaled(svg, scale) {
  const by = Math.min(SCALES[1], Math.max(SCALES[0], parseFloat(scale) || 1));
  return svg.replace(/ width="(\d+)" height="(\d+)"/, (_, w, h) => ` width="${Math.round(w * by)}" height="${Math.round(h * by)}"`);
}

/** @param show full | score | human */
export function reportBadge(report, { theme = 'blueprint', show = 'full' } = {}) {
  const certified = report.status === 'Certified';
  const t = certified ? THEMES[theme] ?? THEMES.blueprint : report.status === 'Needs review' ? THEMES.warn : THEMES.draft;
  const score = report.score === null ? 'n/a' : report.score.toFixed(1);
  const human = report.humanShare === null ? null : span(report.humanShareRange);
  const rated = report.score === null ? score : `${score}/10`;
  const [label, value] = show === 'score' ? ['Traceability', rated]
    : show === 'human' ? ['Declared human share', human ?? 'n/a']
    : [certified ? 'Kobi traceable' : report.status, `${report.score === null ? 'score n/a' : rated} · ${human ? `${human} human (declared)` : 'human n/a'}`];
  return pill({
    theme: t, withCap: !certified, label, value,
    title: `Kobi: ${statusLabel(report.status)}. Traceability ${score}${report.score === null ? '' : ' of 10'}. ${human ? `${human} human` : 'Contribution split unknown'}, by declared evidence. Issued ${formatDate(report.issuedAt)}.`
  });
}

/** One file of a report, such as a blog post kept in the repository. */
export function fileBadge(report, path, { theme = 'blueprint' } = {}) {
  const file = report.files.find((f) => f.path === path);
  if (!file) return messageBadge('File not listed', 'See the files on the certificate');
  const human = file.humanShare === null ? null : span(file.humanShareRange);
  return pill({
    theme: THEMES[theme] ?? THEMES.blueprint, label: path.split('/').at(-1),
    value: human ? `${human} human (declared)` : 'human n/a',
    title: `Kobi file record: ${path}, ${file.commits} commit${file.commits === 1 ? '' : 's'} read. ${human ? `${human} human` : 'Contribution split unknown'}, by declared evidence.`
  });
}

// Names that do not fit in a badge
const SHORT = { 'Brier score': 'Brier', 'Selective accuracy': 'sel. accuracy', 'Detection rate': 'Detected', 'False alarm rate': 'false alarms' };

export function benchmarkBadge(b, { theme = 'blueprint' } = {}) {
  const evaluated = b.state === 'evaluated';
  const value = evaluated
    ? [
        ...b.results.map((r) => `${SHORT[r.metric] ?? r.metric} ${r.display}`),
        b.results.length === 1 && `n=${b.cases}`, // two results leave no room for it
        b.source === 'repository cases' && 'self-reported'
      ].filter(Boolean).join(' · ')
    : b.state === 'invalid' ? 'Invalid evaluation data' : b.cases ? `Not evaluated · ${b.error}` : 'Not evaluated';
  return pill({
    theme: evaluated ? THEMES[theme] ?? THEMES.blueprint : THEMES.draft,
    withCap: !evaluated, label: b.label, value,
    title: `Kobi ${b.label}: ${evaluated ? `${b.results.map((r) => `${r.metric} ${r.display}`).join(', ')}, ${b.cases} cases, from ${b.source}` : value}`
  });
}

export const messageBadge = (title, caption) =>
  pill({ theme: THEMES.draft, withCap: true, label: title, value: caption, title: `Kobi: ${title}. ${caption}` });
