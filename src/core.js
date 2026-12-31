const TIMEOUT = 40e3; // The host stops an audit after 60 seconds, and the check still has to be completed after this.

/**
 * Asks Kobi Core (https://github.com/whoamimi/kobi) to sign a certificate for a repository's default branch.
 * @returns a function that gives { id, url }, or null when there is no certificate. It never rejects, because a check
 *          must not depend on Kobi Core. Undefined when Kobi Core is not set up.
 */
export function createCertifier({ url, apiKey, fetch = globalThis.fetch, log = console }) {
  if (!url || !apiKey) return undefined;
  const endpoint = `${url.replace(/\/+$/, '')}/v1/certificates`;
  return async (repository) => {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        signal: AbortSignal.timeout(TIMEOUT),
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({ repository })
      });
      if (!res.ok) throw new Error(`Kobi Core answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const { id } = await res.json();
      if (!/^KOBI-[\dA-F-]+$/.test(id)) throw new Error('Kobi Core did not return a certificate number');
      return { id, url: `${endpoint}/${id}/report.html` };
    } catch (e) {
      log.error(e);
      return null;
    }
  };
}
