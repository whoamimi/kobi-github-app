// Exports a report and its commit history as provenance, in the W3C's data model (https://www.w3.org/TR/prov-dm/)
// and its JSON form (https://www.w3.org/submissions/prov-json/).
//
//   A commit is an entity: the state of the repository. Making it is an activity, and whoever is on record is an agent.
//   The history is a bundle, and the certificate is that bundle seen as an entity, so that it has provenance too.
import { readFileSync } from 'node:fs';
import { classifyCommit } from './attribution.js';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

// PROV-N does not allow these in a local name unescaped, and encodeURIComponent leaves them.
const local = (v) => encodeURIComponent(v).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const type = (name) => ({ $: name, type: 'xsd:QName' });
const time = (iso) => new Date(iso).toISOString();

/** Collects records. PROV-JSON groups them by kind, and gives relations blank identifiers. */
function recorder() {
  const records = {};
  let n = 0;
  return {
    records,
    // The first description of a thing is kept, because an identifier may be described only once.
    add(kind, id, attributes = {}) { (records[kind] ??= {})[id] ??= attributes; return id; },
    relate(kind, attributes) { (records[kind] ??= {})[`_:r${++n}`] = attributes; }
  };
}

function describeHistory(commits, { boundary }, people) {
  const { records, add, relate } = recorder();
  const known = new Set(commits.map((c) => c.sha));
  const outside = new Set((boundary?.violations ?? []).map((v) => v.sha));
  const account = (c) => add('agent', `account:${local(c.author.login)}`, {
    'prov:type': type(c.author.type === 'Bot' ? 'prov:SoftwareAgent' : 'prov:Person'), 'prov:label': c.author.login
  });
  for (const c of commits) {
    const { kind, tool, accountable, evidence } = classifyCommit(c, people);
    const revision = add('entity', `commit:${c.sha}`, { 'prov:type': type('kobi:Revision'), 'prov:label': c.sha.slice(0, 7) });
    const change = add('activity', `change:${c.sha}`, {
      'prov:endTime': time(c.commit.committer.date), 'prov:type': type('kobi:Change'), 'kobi:kind': kind, 'kobi:basis': evidence,
      ...(accountable !== null && { 'kobi:accountable': accountable }),
      ...(outside.has(c.sha) && { 'kobi:outsideBoundary': true })
    });
    relate('wasGeneratedBy', { 'prov:entity': revision, 'prov:activity': change, 'prov:time': time(c.commit.committer.date) });
    for (const { sha } of c.parents) {
      if (!known.has(sha)) continue; // older than what Kobi read
      relate('used', { 'prov:activity': change, 'prov:entity': `commit:${sha}` });
      relate('wasDerivedFrom', { 'prov:generatedEntity': revision, 'prov:usedEntity': `commit:${sha}`, 'prov:activity': change, 'prov:type': type('prov:Revision') });
    }
    // Kobi abstains on an unknown author, so nobody is named. An agent's own account is named as the tool.
    const person = c.author?.login && kind !== 'ai' && kind !== 'unknown' ? account(c) : null;
    const software = tool && add('agent', `tool:${local(tool)}`, { 'prov:type': type('prov:SoftwareAgent'), 'prov:label': tool });
    for (const agent of [person, software]) if (agent) relate('wasAssociatedWith', { 'prov:activity': change, 'prov:agent': agent });
    if (person && software) relate('actedOnBehalfOf', { 'prov:delegate': software, 'prov:responsible': person, 'prov:activity': change });
  }
  return records;
}

/**
 * @param report  from auditRepo()
 * @param commits the commits it was made from, as GitHub's REST API gives them
 * @param people  from findPeople()
 */
export function provenance(report, commits, people, publicUrl) {
  const { records, add, relate } = recorder();
  const certificate = `certificate:${report.hash}`;
  const audit = add('activity', `audit:${report.hash}`, { 'prov:endTime': report.issuedAt, 'prov:type': type('kobi:Audit') });
  const kobi = add('agent', 'kobi:Kobi', { 'prov:type': type('prov:SoftwareAgent'), 'prov:label': 'Kobi', 'kobi:version': version });
  const method = add('entity', 'kobi:method', { 'prov:type': type('prov:Plan'), 'prov:label': 'Attribution by declared evidence' });
  add('entity', certificate, {
    'prov:type': type('prov:Bundle'), 'prov:label': report.certificate,
    'kobi:status': report.status, 'kobi:confidence': report.confidence, 'kobi:truncated': report.window.truncated,
    ...(report.score !== null && { 'kobi:traceabilityScore': { $: String(report.score), type: 'xsd:double' } }),
    ...(report.humanShare !== null && { 'kobi:humanShare': { $: String(report.humanShare), type: 'xsd:double' } }),
    ...(report.humanShareRange && {
      'kobi:humanShareLow': { $: String(report.humanShareRange.low), type: 'xsd:double' },
      'kobi:humanShareHigh': { $: String(report.humanShareRange.high), type: 'xsd:double' }
    })
  });
  relate('wasGeneratedBy', { 'prov:entity': certificate, 'prov:activity': audit, 'prov:time': report.issuedAt });
  relate('wasAttributedTo', { 'prov:entity': certificate, 'prov:agent': kobi });
  relate('wasAssociatedWith', { 'prov:activity': audit, 'prov:agent': kobi, 'prov:plan': method });
  if (commits.length) {
    const head = add('entity', `commit:${commits[0].sha}`, { 'prov:type': type('kobi:Revision'), 'prov:label': commits[0].sha.slice(0, 7) });
    relate('used', { 'prov:activity': audit, 'prov:entity': head });
    relate('wasDerivedFrom', { 'prov:generatedEntity': certificate, 'prov:usedEntity': head, 'prov:activity': audit });
  }
  const page = `${publicUrl}/c/${report.repo.fullName}`;
  const prefix = {
    kobi: `${publicUrl}/services#`,
    certificate: `${page}#certificate-`,
    audit: `${page}#audit-`,
    change: `${page}#change-`,
    commit: `${report.repo.url}/commit/`,
    account: 'https://github.com/',
    tool: `${publicUrl}/services#tool-`
  };
  return { prefix, ...records, bundle: { [certificate]: { prefix, ...describeHistory(commits, report, people) } } };
}
