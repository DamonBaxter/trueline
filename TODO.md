# TODO

## Done

- Core library: normalize, reconcile, summary
- Dependency-free CSV parser (quoted fields, escaped quotes, CRLF, BOM)
- CLI with config file, table, JSON and CSV output, `--only` filter, exit codes 0/1/2
- Tests for the library, the CSV parser and the CLI (with fixtures)
- package.json (bin, exports, files), MIT LICENSE, README with usage

## Remaining before publishing

- Check the name `trueline` is free on npm (or pick a scoped name)
- Remove `"private": true` from package.json when ready to publish
- Run `npm pack --dry-run` and check the file list
- Add a CHANGELOG
- Add CI (run `npm test` on Node 18, 20, 22)
- Decide on extra input formats (TSV, NDJSON) and a custom delimiter option
- Config option to name a different match rule per field (case-sensitive compare)
- Better table output for very wide evidence (wrapping)
- Tag v0.1.0 and publish (needs an npm account; deliberately not done)
