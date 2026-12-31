const DAY = 24 * 3600e3;
const MAX_ENTRIES = 1000;
const TIMEOUT = 1000;

function withTimeout(promise) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Shared cache timed out')), TIMEOUT); });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/**
 * Report cache. Entries are { at, report, stale } and live for at most a day, as the privacy policy promises.
 * @param shared optional { get(key), set(key, value, { ttl }) } seen by every server. This server's memory
 *               backs it up, so an outage or a used-up allowance does not send every request to GitHub.
 */
export function createCache({ shared, now, log }) {
  const memory = new Map();
  const attempt = async (job) => {
    try { return await withTimeout(job()); } catch (e) { log.error(e); return undefined; }
  };
  return {
    async get(key) {
      for (const [k, { at }] of memory) { // oldest first
        if (now() - at < DAY) break;
        memory.delete(k);
      }
      const entry = (shared && await attempt(() => shared.get(key))) ?? memory.get(key);
      return entry && now() - entry.at < DAY ? entry : undefined;
    },
    async set(key, entry) {
      memory.delete(key);
      memory.set(key, entry);
      if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value);
      if (shared) await attempt(() => shared.set(key, entry, { ttl: DAY / 1000 }));
    }
  };
}
