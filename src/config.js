// Reads the optional .kobi/config.json a repository uses to configure Kobi.

export const CONFIG_PATH = '.kobi/config.json';
export const EVALS_PATH = '.kobi/evals.json';

export class ConfigError extends Error {}

function globList(value, key) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 50) throw new ConfigError(`"${key}" must be a list of up to 50 globs`);
  for (const g of value) {
    // The wildcard cap keeps the generated expressions cheap: repositories are untrusted input.
    if (typeof g !== 'string' || !g || g.length > 200 || g.split(/\*+/).length > 6) {
      throw new ConfigError(`"${key}" has an invalid glob (max 200 characters, 5 wildcards)`);
    }
  }
  return value;
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function parseConfig(text) {
  if (text == null) return { publicBadge: false };
  let raw;
  try { raw = JSON.parse(text); } catch { throw new ConfigError('not valid JSON'); }
  if (!isObject(raw)) throw new ConfigError('must be a JSON object');
  if (raw.publicBadge !== undefined && typeof raw.publicBadge !== 'boolean') throw new ConfigError('"publicBadge" must be true or false');
  if (raw.agents !== undefined && !isObject(raw.agents)) throw new ConfigError('"agents" must be an object');
  const allow = globList(raw.agents?.allow, 'agents.allow');
  const deny = globList(raw.agents?.deny, 'agents.deny');
  if (raw.agents && !allow && !deny) throw new ConfigError('"agents" needs "allow" or "deny"');
  return {
    publicBadge: raw.publicBadge ?? false,
    documents: globList(raw.documents, 'documents'),
    agents: raw.agents ? { allow, deny: deny ?? [] } : undefined
  };
}

/** `*` matches within a folder, `**` across folders. */
export function matchesGlob(path, glob) {
  const source = glob.split(/(\*\*\/|\*\*|\*)/).map((part) => {
    if (part === '**/') return '(?:.*/)?';
    if (part === '**') return '.*';
    if (part === '*') return '[^/]*';
    return part.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
  }).join('');
  return new RegExp(`^${source}$`, 's').test(path);
}

export const matchesAny = (path, globs) => globs.some((g) => matchesGlob(path, g));

/** Agents may never edit the policy that constrains them, or the cases their benchmarks are computed from. */
export function agentMayEdit(path, { allow, deny }) {
  if (path === CONFIG_PATH || path === EVALS_PATH || matchesAny(path, deny)) return false;
  return allow ? matchesAny(path, allow) : true;
}
