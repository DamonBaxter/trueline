# trueline

Reconcile many sources into one true list.

Feed it exports that disagree (CSV or JSON), tell it which columns identify a row, and it gives you one master list. Every row gets a status, the evidence for that status, and which sources it was found in. Built for the person who has five systems and no idea which one is right.

Dependency-free Node (18 or newer). MIT licensed. Not yet published to npm.

## Statuses

- `agreed`: found in every expected source and the compared fields match.
- `conflict`: found, but a compared field has different values.
- `missing`: not found in one or more expected sources.
- `duplicate`: more than one row for the same item inside a single source.

Keys are normalized before matching: case, spaces and hyphens are ignored, so `r3m-001` and `R3M 001` are the same item.

## Command line

Write a `trueline.config.json`:

```json
{
  "sources": [
    { "name": "inventory", "file": "inventory.csv", "key": "tag" },
    { "name": "mdm", "file": "mdm.json", "key": ["tag", "old"] }
  ],
  "fields": ["serial", "owner"],
  "expectIn": ["inventory", "mdm"]
}
```

- `file` is a `.csv` (first row is the header) or a `.json` array of objects. Paths are relative to the config file.
- `key` is a column name, or a list of names. With a list, any of the columns can match, which lets an old id link to a new one.
- `fields` are the columns to compare across sources.
- `expectIn` lists the sources a row should appear in. It defaults to all of them.

Run it:

```
node bin/trueline.mjs                      # uses ./trueline.config.json
node bin/trueline.mjs -c other.json --json
node bin/trueline.mjs --csv > report.csv
node bin/trueline.mjs --only conflict,missing
```

Example (from `test/fixtures`):

```
KEY   STATUS     IN             DETAIL
T001  agreed     inventory,mdm
T002  conflict   inventory,mdm  owner disagrees: "Lee" (inventory) vs "Lee Chang" (mdm)
T004  missing    inventory      Not found in mdm.
T005  duplicate  inventory,mdm  More than one row in inventory. serial disagrees: "QQQ555" (inventory, mdm) vs "QQQ556" (inventory)

4 total: 1 agreed, 1 conflict, 1 missing, 1 duplicate
```

Exit codes: `0` when every row agrees, `1` when any row does not, `2` for usage errors (bad flag, missing or invalid config or file). `--only` changes what is printed, not the exit code.

## Library

```js
import { reconcile, summary } from 'trueline';
import { parseCsv } from 'trueline/csv';
import { readFileSync } from 'node:fs';

const sources = [
  { name: 'inventory', rows: parseCsv(readFileSync('inventory.csv', 'utf8')), key: r => r.tag },
  { name: 'mdm', rows: JSON.parse(readFileSync('mdm.json', 'utf8')), key: r => [r.tag, r.old] }
];

const rows = reconcile(sources, { fields: ['serial', 'owner'] });
console.log(summary(rows)); // { total: 4, agreed: 1, conflict: 1, ... }
for (const r of rows) console.log(r.key, r.status, r.evidence);
```

Each result row has `key`, `status`, `in` (source names), `fields`, `conflicts` and `evidence`.

## Tests

```
npm test
```

or run a file directly, for example `node test/csv.test.mjs`.
