import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const bin = fileURLToPath(new URL('../bin/trueline.mjs', import.meta.url));
const fx = f => fileURLToPath(new URL('./fixtures/' + f, import.meta.url));
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8' });
const demo = ['-c', fx('trueline.config.json')];

test('--help prints usage and exits 0', () => {
  const r = run('--help');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage:/);
});

test('table output lists every status and exits 1', () => {
  const r = run(...demo);
  assert.equal(r.status, 1);
  for (const s of ['agreed', 'conflict', 'missing', 'duplicate']) assert.match(r.stdout, new RegExp(s));
  assert.match(r.stdout, /owner disagrees/);
  assert.match(r.stdout, /4 total/);
});

test('--json is parseable and aliases link rows', () => {
  const r = run(...demo, '--json');
  const out = JSON.parse(r.stdout);
  assert.equal(out.summary.total, 4);
  assert.equal(out.rows.find(x => x.key === 'T002').in.length, 2);
});

test('--csv has a header and quoted evidence', () => {
  const r = run(...demo, '--csv');
  const lines = r.stdout.trim().split('\n');
  assert.equal(lines[0], 'key,status,in,evidence');
  assert.ok(lines.some(l => l.startsWith('T004,missing,inventory,')));
});

test('--only filters but exit code still reflects all rows', () => {
  const r = run(...demo, '--json', '--only', 'conflict,missing');
  const out = JSON.parse(r.stdout);
  assert.deepEqual(out.rows.map(x => x.status).sort(), ['conflict', 'missing']);
  assert.equal(r.status, 1);
});

test('exit 0 when everything agrees', () => {
  const r = run('-c', fx('agree.config.json'));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /2 total: 2 agreed/);
});

test('usage errors exit 2', () => {
  assert.equal(run('--nope').status, 2);
  assert.equal(run('--only', 'bogus', ...demo).status, 2);
  const missing = run('-c', fx('does-not-exist.json'));
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /not found/);
});
