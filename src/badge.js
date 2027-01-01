// SVG badges, generated the way badgen.net does it: one string, with the width of the text added up from a table of
// Verdana's characters, so nothing has to be rendered to know how wide a badge is. The design is that of the pill in
// kobi-vitepress-plugin (src/html.js), which is the model for every Kobi pill: change it there first. GitHub serves
// badges through an image proxy, so they must be fully self-contained: no web fonts, scripts or external references.
import { BOLD, WIDTHS } from './verdana.js';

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

/** The colours of the VitePress pill: text, the names of the facts, lines, the edge and the background. */
export const THEMES = {
  blueprint: { ink: '#0B1230', soft: '#46527A', line: '#1752C9', rule: '#D3DDF5', paper: '#FFFFFF' },
  dark: { ink: '#F2F5FF', soft: '#A9B6E0', line: '#4D86FF', rule: '#24336F', paper: '#0F1B46' }
};
const colours = (theme) => THEMES[theme] ?? THEMES.blueprint;

/** The default size in pixels, and the largest: a badge is never wider than this unless its address asks for a scale. */
export const HEIGHT = 38;
export const MAX_WIDTH = 420;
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

/** All lengths are in tenths of a pixel, as in badgen. The text is 80 high, and the tables are for 110. */
const measure = (chars, table) => Math.floor((chars.reduce((sum, c) => sum + (table[c.charCodeAt()] ?? table[64]), 0) * 8 + 5) / 11);

/** Shortens text that is wider than `max`, and measures it. */
function fit(value, table, max) {
  let chars = [...value];
  if (measure(chars, table) > max) {
    while (chars.length && measure([...chars, '…'], table) > max) chars.pop();
    chars = [...chars, '…'];
  }
  return { text: chars.join(''), width: measure(chars, table) };
}

/**
 * The avatar, in the middle of the round end, and then a line, a name and a value for each fact.
 * @param facts pairs of name and value
 * @param title the full statement, for screen readers and as a tooltip. The pill itself only has room for the result.
 * @param withCap whether the avatar wears its cap, which it does when a result is missing or not good enough
 */
export function pill({ theme: t, facts, title, withCap = false }) {
  const most = MAX_WIDTH * 10 - 508 - 170 * facts.length;
  const sized = (max) => facts.map(([name, value]) => [fit(name, WIDTHS, max), fit(value, BOLD, max)]);
  const total = (list) => list.reduce((sum, [a, b]) => sum + Math.max(a.width, b.width), 0);
  let list = sized(most);
  if (total(list) > most) list = sized(Math.floor(most / facts.length));
  const width = Math.ceil((MAX_WIDTH * 10 - most + total(list)) / 10) * 10;
  let x = 370;
  let lines = '', names = '', values = '';
  for (const [a, b] of list) {
    lines += `M${x + 5} 82V298`;
    names += `<text x="${x + 90}" y="165" textLength="${a.width}">${esc(a.text)}</text>`;
    values += `<text x="${x + 90}" y="273" textLength="${b.width}">${esc(b.text)}</text>`;
    x += 170 + Math.max(a.width, b.width);
  }
  const avatar = t === THEMES.blueprint && !withCap ? SOLID : `<g fill="${t.ink}" stroke="${t.ink}">${OUTLINE}${withCap ? capOn(t.paper) : ''}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width / 10}" height="${HEIGHT}" viewBox="0 0 ${width} 380" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>${STYLE}</style><rect x="5" y="5" width="${width - 10}" height="370" rx="185" fill="${t.paper}" stroke="${t.rule}" stroke-width="10"/><g fill="none" stroke="${t.line}" stroke-width="10"><rect x="45" y="45" width="${width - 90}" height="290" rx="145" pathLength="${Math.floor((width * 2 + 151) / 50) * 5}" stroke-dasharray="3 2"/><path d="${lines}"/></g><g transform="translate(190 190)scale(2)">${avatar}</g><g font-family="Verdana,DejaVu Sans,sans-serif" font-size="80"><g fill="${t.soft}">${names}</g><g fill="${t.ink}" font-weight="700">${values}</g></g></svg>`;
}

/** The badge at `scale` times its default size (0.5 to 3), as in badgen. Only the outer size changes, so it stays sharp. */
export function scaled(svg, scale) {
  const by = Math.min(SCALES[1], Math.max(SCALES[0], parseFloat(scale) || 1));
  return svg.replace(/ width="(\d+)" height="(\d+)"/, (_, w, h) => ` width="${Math.round(w * by)}" height="${Math.round(h * by)}"`);
}

const TRACEABILITY = 'Traceability';
const HUMAN = 'Human, declared';

/** @param show full | score | human */
export function reportBadge(report, { theme, show = 'full' } = {}) {
  const score = report.score === null ? 'n/a' : report.score.toFixed(1);
  const human = report.humanShare === null ? null : span(report.humanShareRange);
  const status = statusLabel(report.status);
  const rated = [TRACEABILITY, report.score === null ? score : `${score}/10`];
  const share = [HUMAN, human ?? 'n/a'];
  return pill({
    theme: colours(theme), withCap: report.status !== 'Certified',
    facts: show === 'score' ? [rated] : show === 'human' ? [share] : [['Kobi record', status], rated, share],
    title: `Kobi: ${status}. Traceability ${score}${report.score === null ? '' : ' of 10'}. ${human ? `${human} human` : 'Contribution split unknown'}, by declared evidence. Issued ${formatDate(report.issuedAt)}.`
  });
}

/** One file of a report, such as a blog post kept in the repository. */
export function fileBadge(report, path, { theme } = {}) {
  const file = report.files.find((f) => f.path === path);
  if (!file) return messageBadge('File not listed', 'See the files on the certificate', { theme });
  const human = file.humanShare === null ? null : span(file.humanShareRange);
  return pill({
    theme: colours(theme), facts: [['File', path.split('/').at(-1)], [HUMAN, human ?? 'n/a']],
    title: `Kobi file record: ${path}, ${file.commits} commit${file.commits === 1 ? '' : 's'} read. ${human ? `${human} human` : 'Contribution split unknown'}, by declared evidence.`
  });
}

export function benchmarkBadge(b, { theme } = {}) {
  const evaluated = b.state === 'evaluated';
  const result = b.state === 'invalid' ? 'Invalid data' : 'Not evaluated';
  const facts = evaluated
    ? [...b.results.map((r) => [r.metric, r.display]), b.source === 'repository cases' ? ['Self-reported', `${b.cases} cases`] : ['Measured', `${b.cases} cases`]]
    : [['Result', result], ...(b.state !== 'invalid' && b.cases ? [['Cases', b.error.replace(' cases', '')]] : [])];
  return pill({
    theme: colours(theme), withCap: !evaluated, facts: [['Kobi benchmark', b.label], ...facts],
    title: `Kobi ${b.label}: ${evaluated ? `${b.results.map((r) => `${r.metric} ${r.display}`).join(', ')}, ${b.cases} cases, from ${b.source}` : facts.map(([, v]) => v).join(', ')}`
  });
}

export const messageBadge = (title, caption, { theme } = {}) =>
  pill({ theme: colours(theme), withCap: true, facts: [[title, caption]], title: `Kobi: ${title}. ${caption}` });
