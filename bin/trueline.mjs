#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve, extname } from 'node:path';
import { reconcile, summary } from '../src/trueline.mjs';
import { parseCsv, toCsv } from '../src/csv.mjs';

const STATUSES = ['agreed', 'conflict', 'missing', 'duplicate'];

const HELP = `trueline: reconcile many sources into one true list.

Usage:
  trueline [options]

Options:
  -c, --config <file>   Config file (default: trueline.config.json)
  --json                Print results as JSON
  --csv                 Print results as CSV
  --only <statuses>     Comma list of statuses to show: ${STATUSES.join(', ')}
  -h, --help            Show this help
  -v, --version         Show version

Config (trueline.config.json):
  {
    "sources": [{ "name": "inventory", "file": "inventory.csv", "key": "tag" }],
    "fields": ["serial", "owner"],
    "expectIn": ["inventory", "mdm"]
  }
  "key" is a column name or a list of column names (any may match, so old
  ids can link to new ones). File paths are relative to the config file.

Exit codes: 0 all agree, 1 something needs attention, 2 usage error.
`;

class UsageError extends Error {}

function parseArgs(argv) {
  const o = { config: 'trueline.config.json', format: 'table', only: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const need = () => { if (i + 1 >= argv.length) throw new UsageError(`${a} needs a value.`); return argv[++i]; };
    if (a === '-h' || a === '--help') o.help = true;
    else if (a === '-v' || a === '--version') o.version = true;
    else if (a === '-c' || a === '--config') o.config = need();
    else if (a === '--json') o.format = 'json';
    else if (a === '--csv') o.format = 'csv';
    else if (a === '--only') {
      o.only = need().split(',').map(s => s.trim()).filter(Boolean);
      const bad = o.only.filter(s => !STATUSES.includes(s));
      if (bad.length || !o.only.length) throw new UsageError(`Unknown status in --only: ${bad.join(', ') || '(empty)'}. Use ${STATUSES.join(', ')}.`);
    } else throw new UsageError(`Unknown option: ${a}`);
  }
  return o;
}

function loadConfig(path) {
  if (!existsSync(path)) throw new UsageError(`Config file not found: ${path}`);
  let cfg;
  try { cfg = JSON.parse(readFileSync(path, 'utf8')); }
  catch (e) { throw new UsageError(`Config is not valid JSON: ${e.message}`); }
  if (!Array.isArray(cfg.sources) || !cfg.sources.length) throw new UsageError('Config needs a non-empty "sources" list.');
  if (cfg.fields !== undefined && !Array.isArray(cfg.fields)) throw new UsageError('"fields" must be a list of column names.');
  if (cfg.expectIn !== undefined && !Array.isArray(cfg.expectIn)) throw new UsageError('"expectIn" must be a list of source names.');
  const names = new Set();
  for (const s of cfg.sources) {
    if (!s || !s.name || !s.file || !s.key) throw new UsageError('Each source needs "name", "file" and "key".');
    if (names.has(s.name)) throw new UsageError(`Duplicate source name: ${s.name}`);
    names.add(s.name);
  }
  for (const n of cfg.expectIn || []) if (!names.has(n)) throw new UsageError(`expectIn names unknown source: ${n}`);
  return cfg;
}

function loadSource(s, baseDir) {
  const file = resolve(baseDir, s.file);
  if (!existsSync(file)) throw new UsageError(`Source file not found for "${s.name}": ${s.file}`);
  const text = readFileSync(file, 'utf8');
  const ext = extname(file).toLowerCase();
  let rows;
  if (ext === '.json') {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new UsageError(`${s.file} is not valid JSON: ${e.message}`); }
    rows = Array.isArray(data) ? data : data && Array.isArray(data.rows) ? data.rows : null;
    if (!rows) throw new UsageError(`${s.file} must be a JSON array of objects (or { "rows": [...] }).`);
  } else if (ext === '.csv') {
    try { rows = parseCsv(text); } catch (e) { throw new UsageError(`${s.file}: ${e.message}`); }
  } else throw new UsageError(`Unsupported file type for "${s.name}": ${s.file} (use .csv or .json).`);
  const cols = [s.key].flat();
  return { name: s.name, rows, key: row => cols.map(c => row[c]) };
}

function table(rows) {
  const head = ['KEY', 'STATUS', 'IN', 'DETAIL'];
  const body = rows.map(r => [r.key, r.status, r.in.join(','), r.status === 'agreed' ? '' : r.evidence.join(' ')]);
  const all = [head, ...body];
  const w = [0, 1, 2].map(i => Math.max(...all.map(r => r[i].length)));
  return all.map(r => [0, 1, 2].map(i => r[i].padEnd(w[i])).join('  ') + '  ' + r[3]).map(l => l.trimEnd()).join('\n') + '\n';
}

function render(rows, format, sum) {
  if (format === 'json') return JSON.stringify({ summary: sum, rows }, null, 2) + '\n';
  if (format === 'csv') return toCsv(rows.map(r => [r.key, r.status, r.in.join(';'), r.evidence.join(' ')]), ['key', 'status', 'in', 'evidence']);
  const counts = Object.entries(sum).filter(([k]) => k !== 'total').map(([k, v]) => `${v} ${k}`).join(', ');
  return (rows.length ? table(rows) : 'No rows to show.\n') + `\n${sum.total} total${counts ? ': ' + counts : ''}\n`;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) { process.stdout.write(HELP); return 0; }
  if (opts.version) {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    process.stdout.write(pkg.version + '\n'); return 0;
  }
  const configPath = resolve(opts.config);
  const cfg = loadConfig(configPath);
  const sources = cfg.sources.map(s => loadSource(s, dirname(configPath)));
  const all = reconcile(sources, { fields: cfg.fields || [], expectIn: cfg.expectIn });
  const needsAttention = all.some(r => r.status !== 'agreed');
  const shown = opts.only ? all.filter(r => opts.only.includes(r.status)) : all;
  process.stdout.write(render(shown, opts.format, summary(shown)));
  return needsAttention ? 1 : 0;
}

try { process.exitCode = main(); }
catch (e) {
  if (e instanceof UsageError) { process.stderr.write(`trueline: ${e.message}\nTry: trueline --help\n`); process.exitCode = 2; }
  else throw e;
}
