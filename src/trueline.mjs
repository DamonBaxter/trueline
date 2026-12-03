// trueline: reconcile many sources into one true list.
// A source: { name, rows: [{...}], key: row => string | string[] }  (key values are normalized ids)
// Result rows: { key, status, in: [names], fields: {field: {value, by}}, conflicts: [{field, values}], evidence: [lines] }

export const normalize = v => String(v ?? '').trim().toUpperCase().replace(/[\s-]+/g, '');

export function reconcile(sources, { fields = [], expectIn = sources.map(s => s.name) } = {}) {
  const map = new Map();
  for (const source of sources) {
    for (const row of source.rows) {
      const keys = [source.key(row)].flat().map(normalize).filter(Boolean);
      if (!keys.length) continue;
      let entry = keys.map(k => map.get(k)).find(Boolean);
      if (!entry) { entry = { keys: new Set(), seen: new Map() }; }
      for (const k of keys) { entry.keys.add(k); map.set(k, entry); }
      if (!entry.seen.has(source.name)) entry.seen.set(source.name, []);
      entry.seen.get(source.name).push(row);
    }
  }
  const entries = [...new Set(map.values())];
  return entries.map(entry => {
    const names = [...entry.seen.keys()];
    const missing = expectIn.filter(n => !names.includes(n));
    const dup = names.filter(n => entry.seen.get(n).length > 1);
    const out = { key: [...entry.keys][0], in: names, fields: {}, conflicts: [], evidence: [] };
    for (const f of fields) {
      const values = new Map();
      for (const n of names) for (const row of entry.seen.get(n)) {
        const v = row[f]; if (v === undefined || v === null || v === '') continue;
        const norm = normalize(v);
        if (!values.has(norm)) values.set(norm, { value: v, by: [] });
        values.get(norm).by.push(n);
      }
      if (values.size === 1) { const only = [...values.values()][0]; out.fields[f] = only; }
      else if (values.size > 1) out.conflicts.push({ field: f, values: [...values.values()] });
    }
    out.status = dup.length ? 'duplicate' : out.conflicts.length ? 'conflict'
      : missing.length ? 'missing' : 'agreed';
    if (dup.length) out.evidence.push(`More than one row in ${dup.join(', ')}.`);
    for (const n of missing) out.evidence.push(`Not found in ${n}.`);
    for (const c of out.conflicts) out.evidence.push(`${c.field} disagrees: ` + c.values.map(v => `${JSON.stringify(v.value)} (${v.by.join(', ')})`).join(' vs '));
    if (out.status === 'agreed') out.evidence.push(`All of ${names.join(', ')} agree.`);
    return out;
  }).sort((a, b) => a.key.localeCompare(b.key));
}

export function summary(rows) {
  const by = {};
  for (const r of rows) by[r.status] = (by[r.status] || 0) + 1;
  return { total: rows.length, ...by };
}
