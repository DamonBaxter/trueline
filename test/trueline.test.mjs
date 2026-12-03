import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcile, summary, normalize } from '../src/trueline.mjs';

const A = { name: 'inventory', key: r => r.tag, rows: [
  { tag: 'R3M-001', serial: 'ABC123', owner: 'Sam' },
  { tag: 'r3m-002', serial: 'DEF456', owner: 'Lee' },
  { tag: 'R3M-004', serial: 'ZZZ999' }
]};
const B = { name: 'mdm', key: r => [r.tag, r.old], rows: [
  { tag: 'R3M 001', serial: 'ABC123', owner: 'Sam' },
  { tag: 'R3M-003', old: 'R3M-002', serial: 'DEF456', owner: 'Lee Chang' }
]};

test('agreement, aliases, conflicts, missing and duplicates come out labeled', () => {
  const rows = reconcile([A, B], { fields: ['serial', 'owner'] });
  const byKey = Object.fromEntries(rows.map(r => [r.key, r]));
  assert.equal(byKey[normalize('R3M-001')].status, 'agreed');
  const renamed = rows.find(r => r.in.length === 2 && r.status === 'conflict');
  assert.ok(renamed.evidence.some(l => l.includes('owner disagrees')));
  assert.equal(byKey[normalize('R3M-004')].status, 'missing');
  assert.deepEqual(summary(rows), { total: 3, agreed: 1, conflict: 1, missing: 1 });
});

test('duplicates in one source are flagged, not merged away', () => {
  const rows = reconcile([{ name: 's', key: r => r.id, rows: [{ id: 'X', v: 1 }, { id: 'X', v: 2 }] }], { fields: ['v'] });
  assert.equal(rows[0].status, 'duplicate');
});
