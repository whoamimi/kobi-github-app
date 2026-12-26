const $ = (id) => document.getElementById(id);

// Theme
const root = document.documentElement;
let saved = null;
try { saved = localStorage.getItem('kobi-theme'); } catch { /* storage may be blocked */ }
if (saved) root.dataset.theme = saved;
$('theme')?.addEventListener('click', () => {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem('kobi-theme', root.dataset.theme); } catch { /* ignore */ }
});

// Mascot reacts to the repository field
const input = $('repo');
const eyes = $('mascot')?.querySelectorAll('path');
if (input && eyes) {
  const faces = {
    idle: ['M41 46Q38 52 41 58', 'M59 46Q62 52 59 58'],
    focus: ['M41 46Q38 52 41 58', 'M57 47L63 52 57 57'],
    thinking: ['M43 47L38 52 43 57', 'M57 47L62 52 57 57'],
    happy: ['M36 56Q40 47 44 56', 'M56 56Q60 47 64 56']
  };
  const face = (name) => faces[name].forEach((d, i) => eyes[i].setAttribute('d', d));
  input.addEventListener('focus', () => face('focus'));
  input.addEventListener('input', () => face('thinking'));
  input.addEventListener('blur', () => face(input.value ? 'happy' : 'idle'));
}
document.querySelector('.lookup')?.addEventListener('submit', (e) => {
  const button = e.target.querySelector('button');
  button.textContent = 'Reading history…';
  button.setAttribute('aria-busy', 'true');
});
// Restores the label when the page comes back from the history cache.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

// Copy buttons
async function copy(button, text) {
  const label = button.textContent;
  let done = 'Copied';
  try { await navigator.clipboard.writeText(text); } catch { done = 'Copy failed'; }
  button.textContent = done;
  setTimeout(() => { button.textContent = label; }, 1600);
}
document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => copy(b, b.dataset.copy)));

// Embed builder
const embed = $('embed');
if (embed) {
  const { badge, link } = embed.dataset;
  const image = embed.querySelector('img');
  const update = () => {
    const choice = $('embed-badge').value;
    const [path, query] = choice.startsWith('/') ? [choice, ''] : ['', choice.slice(1)];
    const params = new URLSearchParams(query);
    if ($('embed-theme').value) params.set('theme', $('embed-theme').value);
    const tail = `${path}.svg${params.size ? `?${params}` : ''}`;
    const name = path ? `Kobi: ${$('embed-badge').selectedOptions[0].text}` : 'Kobi certificate';
    image.src = new URL(badge).pathname + tail;
    $('snippet').textContent = $('embed-format').value === 'md'
      ? `[![${name}](${badge}${tail})](${link})`
      : `<a href="${link}"><img src="${(badge + tail).replaceAll('&', '&amp;')}" alt="${name}" height="65"></a>`;
  };
  embed.querySelectorAll('select').forEach((s) => s.addEventListener('change', update));
  update();
  $('copy-snippet').addEventListener('click', (e) => copy(e.currentTarget, $('snippet').textContent));
}
