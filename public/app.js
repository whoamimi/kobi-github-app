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
document.querySelectorAll('[data-copy-from]').forEach((b) => b.addEventListener('click', () => copy(b, $(b.dataset.copyFrom).textContent)));

/** The end of a badge address: `choice` is a benchmark (/tamper) or a query (?show=score). */
function badgeTail(choice, theme) {
  const [path, query] = choice.startsWith('/') ? [choice, ''] : ['', choice.slice(1)];
  const params = new URLSearchParams(query);
  if (theme) params.set('theme', theme);
  return `${path}.svg${params.size ? `?${params}` : ''}`;
}
const snippet = (format, { name, image, link }) => format === 'md'
  ? `[![${name}](${image})](${link})`
  : `<a href="${link}"><img src="${image.replaceAll('&', '&amp;')}" alt="${name}" height="65"></a>`;
const badgeName = (select) => select.value.startsWith('/') ? `Kobi: ${select.selectedOptions[0].text}` : select.value.startsWith('?file=') ? 'Kobi file record' : 'Kobi certificate';

// Embed builder
const embed = $('embed');
if (embed) {
  const { badge, link } = embed.dataset;
  const image = embed.querySelector('img');
  const update = () => {
    const tail = badgeTail($('embed-badge').value, $('embed-theme').value);
    image.src = new URL(badge).pathname + tail;
    $('snippet').textContent = snippet($('embed-format').value, { name: badgeName($('embed-badge')), image: badge + tail, link });
  };
  embed.querySelectorAll('select').forEach((s) => s.addEventListener('change', update));
  update();
  $('copy-snippet').addEventListener('click', (e) => copy(e.currentTarget, $('snippet').textContent));
}

// Badge builder in the guide
const builder = $('builder');
if (builder) {
  const { owner, repo, badge, theme, file, format } = builder.elements;
  const { origin } = builder.dataset;
  const image = $('builder-preview').querySelector('img');
  const details = () => {
    // People paste whole addresses, so take the parts out of them.
    const [first, second] = owner.value.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').split('/');
    const parts = [first, repo.value.trim().split('/').filter(Boolean).at(-1) ?? second ?? ''].map((v) => v.replace(/\.git$/i, ''));
    const valid = /^[a-z\d][a-z\d-]{0,38}$/i.test(parts[0]) && /^(?!\.+$)[\w.-]{1,100}$/.test(parts[1]);
    const choice = badge.value === '?file=' ? `?file=${encodeURIComponent(file.value.trim() || 'posts/my-post.md')}` : badge.value;
    return { name: valid ? parts.join('/') : null, tail: badgeTail(choice, theme.value) };
  };
  const write = () => {
    const { name, tail } = details();
    const at = name ?? 'OWNER/REPO';
    $('builder-file').hidden = badge.value !== '?file=';
    $('builder-code').textContent = snippet(format.value, { name: badgeName(badge), image: `${origin}/badge/${at}${tail}`, link: `${origin}/c/${at}` });
  };
  // Reading a history takes GitHub requests, so the preview waits until a field is finished.
  const preview = () => {
    const { name, tail } = details();
    const src = name ? `/badge/${name}${tail}` : '/badges/KR-FR.svg';
    if (image.getAttribute('src') !== src) image.src = src;
    $('builder-hint').textContent = name ? `Badge of ${name}. The first badge can take approximately one minute.` : 'Sample badge. Enter a repository to display its own badge.';
  };
  builder.addEventListener('input', write);
  builder.addEventListener('change', () => { write(); preview(); });
  builder.addEventListener('submit', (e) => e.preventDefault());
  write();
  preview();
}

// Badge lookup
const filter = $('filter');
if (filter) {
  const groups = [...document.querySelectorAll('.group')].map((group) => ({ group, rows: [...group.querySelectorAll('tbody tr')] }));
  const apply = () => {
    const words = filter.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const { group, rows } of groups) {
      for (const row of rows) row.hidden = !words.every((w) => row.textContent.toLowerCase().includes(w));
      const left = rows.filter((row) => !row.hidden).length;
      group.hidden = !left;
      shown += left;
    }
    $('filter-count').textContent = words.length ? `${shown} badge${shown === 1 ? '' : 's'} found` : '';
  };
  filter.addEventListener('input', apply);
  apply();
}
