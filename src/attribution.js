// Decides who made a commit, using only evidence recorded in the commit itself.
//
//   human       linked GitHub account, no AI marker
//   assisted    human author, but the commit declares an AI tool
//   ai          authored by an AI agent identity
//   automation  dependency / CI bots (excluded from the human vs AI split)
//   merge       merge commits (excluded: they carry no authored change)
//   unknown     not enough evidence, so Kobi abstains

// Matching is on email or exact account login. Display names are only trusted
// when they are unambiguous product names ("Claude" alone is also a person's name).
const AGENTS = [
  { tool: 'Claude', email: /@anthropic\.com$/i, login: /^claude(\[bot\])?$/i, name: /^claude (code|opus|sonnet|haiku|fable)\b/i },
  { tool: 'GitHub Copilot', email: /(^|\+)copilot(-swe-agent\[bot\])?@users\.noreply\.github\.com$/i, login: /^(copilot|copilot-swe-agent(\[bot\])?)$/i, name: /^(github )?copilot$/i },
  { tool: 'Cursor', email: /^cursoragent@cursor\.com$/i, login: /^(cursoragent|cursor\[bot\])$/i, name: /^cursor agent$/i },
  { tool: 'OpenAI Codex', email: /^(codex|noreply)@openai\.com$/i, login: /^chatgpt-codex-connector(\[bot\])?$/i, name: /^(openai )?codex$/i },
  { tool: 'Devin', email: /devin-ai-integration\[bot\]@users\.noreply\.github\.com$/i, login: /^devin-ai-integration(\[bot\])?$/i, name: /^devin ai$/i },
  { tool: 'Jules', email: /google-labs-jules\[bot\]@users\.noreply\.github\.com$/i, login: /^google-labs-jules(\[bot\])?$/i },
  { tool: 'Gemini', email: /gemini-code-assist\[bot\]@users\.noreply\.github\.com$/i, login: /^gemini-(code-assist|cli)(\[bot\])?$/i, name: /^gemini (cli|code assist)$/i },
  { tool: 'Aider', email: /@aider\.chat$/i, name: /^aider\b|\(aider\)$/i },
  { tool: 'OpenCode', email: /^noreply@opencode\.ai$|(^|\+)opencode-agent(\[bot\])?@users\.noreply\.github\.com$/i, login: /^opencode-agent(\[bot\])?$/i, name: /^opencode( \(.+\))?$/i },
  { tool: 'Windsurf', email: /^(cascade|noreply)@windsurf\.(ai|com)$|(^|\+)windsurf-bot\[bot\]@users\.noreply\.github\.com$/i, login: /^windsurf-bot(\[bot\])?$/i, name: /^windsurf( cascade)?$/i },
  { tool: 'Amazon Q', email: /(^|\+)amazon-q-developer\[bot\]@users\.noreply\.github\.com$/i, login: /^amazon-q-developer(\[bot\])?$/i, name: /^amazon q( developer)?$/i },
  // "Kiro" alone is also a person's name.
  { tool: 'Kiro', email: /^(noreply@kiro\.dev|kiro@amazon\.com)$|(^|\+)kiro-agent(\[bot\])?@users\.noreply\.github\.com$/i, login: /^kiro-agent(\[bot\])?$/i, name: /^kiro agent$/i }
];

const TRAILER = /^(co-authored-by|assisted-by|generated-by):\s*(.+?)\s*$/gim;
const FOOTER = /^\W*generated (?:with|by) \[?(claude code|github copilot|cursor|codex|openai codex|devin|jules|gemini cli|aider)\b/im;

export function matchAgent({ name = '', email = '', login = '' }) {
  return AGENTS.find((a) =>
    (email && a.email?.test(email)) || (login && a.login?.test(login)) || (name && a.name?.test(name)))?.tool ?? null;
}

function trailers(message) {
  return [...message.matchAll(TRAILER)].map(([, key, value]) => {
    const person = value.match(/^(.*?)\s*<([^<>]*)>$/);
    return { key: key.toLowerCase(), name: person ? person[1] : value, email: person ? person[2] : '' };
  });
}

/** People sign trailers with an email address. Tools are named without one, or with a no-reply or bot address. */
const namesPerson = ({ name, email }) =>
  email.includes('@') && !/^(no-?reply|ai|bot|agent)@/i.test(email) && !/\[bot\]/i.test(name + email);

/** The people a commit names as co-authors. Anyone can write a name here, so this alone does not show that they exist. */
export const coAuthors = (message) => trailers(message ?? '').filter((t) =>
  t.key === 'co-authored-by' && t.email && !matchAgent(t) && !/\[bot\]/i.test(t.name + t.email));

/**
 * @param c      a commit object from GitHub's REST API
 * @param people the email addresses that belong to a person's account, from findPeople(). A co-author who is not among
 *               them does not make a commit accountable. The class of a commit does not depend on this.
 */
export function classifyCommit(c, people = new Set()) {
  const message = c.commit.message ?? '';
  const author = { name: c.commit.author?.name, email: c.commit.author?.email, login: c.author?.login };
  const base = { sha: c.sha, tool: null, accountable: null };

  if ((c.parents?.length ?? 0) > 1) return { ...base, kind: 'merge', evidence: 'More than one parent' };

  const lines = trailers(message);
  const humanCoAuthor = coAuthors(message).some((t) => people.has(t.email.toLowerCase()));

  // Aider writes "Jane Doe (aider)": a person driving the tool, not an agent account.
  const aiderDriver = /\(aider\)$/i.test(author.name ?? '');
  const authorTool = matchAgent(author);
  if (authorTool && !aiderDriver) {
    return { ...base, kind: 'ai', tool: authorTool, accountable: humanCoAuthor, evidence: `Authored by ${authorTool}` };
  }
  const footer = message.match(FOOTER);
  const footerTool = footer && (matchAgent({ name: footer[1] }) ?? footer[1]);
  if (c.author?.type === 'Bot' || /\[bot\]/i.test(`${author.name}${author.email}`)) {
    // An agent run from a workflow commits as that workflow's bot, and only its trailer names the agent.
    const botTool = lines.map(matchAgent).find(Boolean) ?? footerTool;
    if (botTool) return { ...base, kind: 'ai', tool: botTool, accountable: humanCoAuthor, evidence: `Automation account declaring ${botTool}` };
    return { ...base, kind: 'automation', evidence: 'Automation account' };
  }

  let tool = aiderDriver ? 'Aider' : null;
  let evidence = tool && 'Author name declares Aider';
  if (!tool) {
    for (const t of lines) {
      tool = matchAgent(t) ?? (t.key !== 'co-authored-by' && !namesPerson(t) ? t.name.slice(0, 40) : null);
      if (tool) { evidence = `${t.key} trailer`; break; }
    }
  }
  if (!tool && footerTool) { tool = footerTool; evidence = 'Generated-with footer'; }
  if (tool) return { ...base, kind: 'assisted', tool, accountable: Boolean(c.author?.login), evidence };

  if (c.author?.login) return { ...base, kind: 'human', evidence: 'Linked account, no AI marker' };
  return { ...base, kind: 'unknown', evidence: 'Author email is not linked to a GitHub account' };
}

export const isAi = (kind) => kind === 'ai' || kind === 'assisted';

/** Assisted work counts half to each side. Returns null when nothing is attributable. */
export function humanShare({ human = 0, assisted = 0, ai = 0 }) {
  const total = human + assisted + ai;
  return total ? (human + assisted / 2) / total : null;
}

/** The share if every unattributed commit were by AI, and if every one were human. Returns null when there are no commits. */
export function humanShareRange({ human = 0, assisted = 0, ai = 0, unknown = 0 }) {
  const total = human + assisted + ai + unknown;
  const known = human + assisted / 2;
  return total ? { low: known / total, high: (known + unknown) / total } : null;
}
