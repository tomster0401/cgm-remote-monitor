'use strict';

// Fail closed if audit data is missing or new advisories appear. The only
// documented exceptions are the current legacy request chain; see the report.
const fs = require('fs');
const assert = require('assert');
const audit = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
assert(!audit.error && audit.metadata && audit.vulnerabilities, 'Invalid npm audit response');
const allowed = {
  'minimed-connect-to-nightscout': ['request'],
  request: ['https://github.com/advisories/GHSA-p8p7-x288-28g6', 'uuid'],
  'share2nightscout-bridge': ['request'],
  uuid: ['https://github.com/advisories/GHSA-w5hq-g745-h8pq']
};
for (const [name, finding] of Object.entries(audit.vulnerabilities)) {
  assert(finding.severity === 'moderate' && Object.hasOwn(allowed, name), `Unapproved finding: ${name} (${finding.severity})`);
  assert(Array.isArray(finding.via) && finding.via.length > 0, `Missing advisory information: ${name}`);
  for (const via of finding.via) {
    const id = typeof via === 'string' ? via : via.url;
    assert(allowed[name].includes(id), `New advisory for ${name}: ${id}`);
  }
  assert(finding.nodes.every(node => node === 'node_modules/' + name || (name === 'uuid' && node === 'node_modules/request/node_modules/uuid')), `Unexpected dependency path: ${name}`);
}
const counts = audit.metadata.vulnerabilities;
assert(counts && counts.high === 0 && counts.critical === 0 && counts.low === 0 && counts.info === 0 && counts.total === Object.keys(audit.vulnerabilities).length, 'Unexpected audit totals');
console.log('Audit gate passed; documented legacy findings:', Object.keys(audit.vulnerabilities).join(', ') || 'none');
