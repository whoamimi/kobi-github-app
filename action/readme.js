// Writes badges into a Markdown file, between two markers.

const START = '<!-- kobi:start -->';
const END = '<!-- kobi:end -->';
const HISTORY = { full: '', score: '?show=score', human: '?show=human' };
const BENCHMARKS = ['attribution', 'provenance', 'citations', 'authorisation', 'disclosure', 'reproducibility', 'tamper', 'uncertainty'];

/** @returns {string} the badges as Markdown, one on each line */
export function badgeMarkdown({ badges, theme, repository, serviceUrl }) {
  if (!['light', 'dark'].includes(theme)) throw new Error(`"theme" must be light or dark, not "${theme}".`);
  const names = [...new Set(badges.split(/[\s,]+/).filter(Boolean))];
  if (!names.length) throw new Error('"badges" is empty.');
  return names.map((name) => {
    const history = Object.hasOwn(HISTORY, name);
    if (!history && !BENCHMARKS.includes(name)) throw new Error(`There is no badge called "${name}". Choose from ${[...Object.keys(HISTORY), ...BENCHMARKS].join(', ')}.`);
    const query = [history && HISTORY[name].slice(1), theme === 'dark' && 'theme=dark'].filter(Boolean).join('&');
    const image = `${serviceUrl}/badge/${repository}${history ? '' : `/${name}`}.svg${query && `?${query}`}`;
    return `[![Kobi ${history ? 'certificate' : name}](${image})](${serviceUrl}/c/${repository})`;
  }).join('\n');
}

/** Puts the badges between the markers. Without markers, they go under the first title, or at the top. */
export function insertBadges(text, markdown) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const block = [START, ...markdown.split('\n'), END].join(eol);
  const start = text.indexOf(START);
  const end = text.indexOf(END);
  if (start !== -1 && end > start) return text.slice(0, start) + block + text.slice(end + END.length);
  if (start !== -1 || end !== -1) throw new Error(`The file needs both ${START} and ${END}, in this order.`);

  const lines = text.split(eol);
  let fence = null;
  const title = lines.findIndex((line) => {
    const mark = line.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
    if (mark) fence = fence ? (mark.startsWith(fence) ? null : fence) : mark;
    return !fence && /^# /.test(line);
  });
  const rest = lines.slice(title + 1);
  while (rest.length && !rest[0].trim()) rest.shift();
  return [...(title === -1 ? [] : [...lines.slice(0, title + 1), '']), block, '', ...rest].join(eol);
}
