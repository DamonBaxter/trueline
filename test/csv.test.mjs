import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, parseCsvRows, toCsv } from '../src/csv.mjs';

test('plain rows become objects keyed by header', () => {
  assert.deepEqual(parseCsv('a,b\n1,2\n3,4\n'), [{ a: '1', b: '2' }, { a: '3', b: '4' }]);
});

test('quoted fields keep commas, newlines and escaped quotes', () => {
  const rows = parseCsv('a,b\n"x, y","line1\nline2"\n"say ""hi""",z\n');
  assert.deepEqual(rows, [{ a: 'x, y', b: 'line1\nline2' }, { a: 'say "hi"', b: 'z' }]);
});

test('CRLF, BOM, blank lines and missing final newline', () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n1,2\r\n\r\n3,4'), [{ a: '1', b: '2' }, { a: '3', b: '4' }]);
});

test('empty fields and short rows', () => {
  assert.deepEqual(parseCsv('a,b,c\n1,,3\n4\n'), [{ a: '1', b: '', c: '3' }, { a: '4', b: '', c: '' }]);
  assert.deepEqual(parseCsvRows('"",x\n'), [['', 'x']]);
});

test('empty input gives no rows, unterminated quote throws', () => {
  assert.deepEqual(parseCsv(''), []);
  assert.throws(() => parseCsv('a\n"oops'), /Unterminated/);
});

test('toCsv escapes and round-trips', () => {
  const out = toCsv([['x, y', 'say "hi"']], ['a', 'b']);
  assert.deepEqual(parseCsv(out), [{ a: 'x, y', b: 'say "hi"' }]);
});
