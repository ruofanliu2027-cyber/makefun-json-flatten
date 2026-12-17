// Fastest Nested JSON Flattener to Dotted CSV.
// Reads the sole /input/<id>.in (a JSON array of objects), flattens nested
// plain objects into dotted column names, keeps arrays as compact JSON,
// sorts columns by UTF-16 code units (JavaScript's default sort), and
// writes CSV with LF endings to /output/<id>.out. A field is quoted
// exactly when it contains a comma, double quote, LF or CR; inner double
// quotes are doubled. Null and missing fields are empty cells; an empty
// object names no column.
//
// Speed: one JSON.parse, then a single walk per row. Column paths are
// cached in a trie keyed by individual key segments, so repeated shapes
// never rebuild or re-hash a full dotted name; a leaf node remembers its
// column index. A dotted key ("a.b") and the nested path a.b are distinct
// trie nodes that resolve, once, to the same column through the name map.
// Each row records flat [columnIndex, escapedCell] pairs, which are then
// permuted into sorted-header order and joined.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const NEEDS_QUOTE = /[",\n\r]/;

function escapeField(s) {
  if (!NEEDS_QUOTE.test(s)) return s;
  return s.includes('"')
    ? '"' + s.replaceAll('"', '""') + '"'
    : '"' + s + '"';
}

const inputName = readdirSync('/input')[0];
const id = inputName.endsWith('.in') ? inputName.slice(0, -3) : inputName;
const rows = JSON.parse(readFileSync('/input/' + inputName, 'utf8'));

// Column registry: full dotted name -> insertion index. A null-prototype
// object keeps names like "__proto__" and "constructor" ordinary.
const colIndex = Object.create(null);
const colNames = [];

// Trie node: { kids, idx, name }. kids is created lazily, only for paths
// that hold a nested object in some row; idx is -1 until the path is first
// seen as a leaf, then holds its column index.
const root = { kids: Object.create(null), idx: -1, name: '' };

// Per row, a flat list of [columnIndex, escapedCell, ...] pairs.
const rowPairs = new Array(rows.length);

function walk(obj, node, pairs) {
  let kids = node.kids;
  if (kids === null) kids = node.kids = Object.create(null);
  for (const key in obj) {
    let child = kids[key];
    if (child === undefined) {
      child = {
        kids: null,
        idx: -1,
        name: node.name === '' ? key : node.name + '.' + key,
      };
      kids[key] = child;
    }
    const v = obj[key];
    const t = typeof v;
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      walk(v, child, pairs); // nested plain object; {} adds no column
      continue;
    }
    let idx = child.idx;
    if (idx < 0) {
      idx = colIndex[child.name];
      if (idx === undefined) {
        idx = colNames.length;
        colIndex[child.name] = idx;
        colNames.push(child.name);
      }
      child.idx = idx;
    }
    if (t === 'string') {
      pairs.push(idx, NEEDS_QUOTE.test(v)
        ? (v.includes('"') ? '"' + v.replaceAll('"', '""') + '"' : '"' + v + '"')
        : v);
    } else if (t === 'number') {
      pairs.push(idx, '' + v); // same form as JSON.stringify for numbers
    } else if (t === 'boolean') {
      pairs.push(idx, v ? 'true' : 'false');
    } else if (v === null) {
      pairs.push(idx, '');
    } else {
      // Array: compact JSON. Its text holds no literal LF/CR (strings in
      // it are escaped), so only a quote or comma forces CSV quoting.
      const s = JSON.stringify(v);
      pairs.push(idx, s.includes('"')
        ? '"' + s.replaceAll('"', '""') + '"'
        : (s.includes(',') ? '"' + s + '"' : s));
    }
  }
}

for (let r = 0; r < rows.length; r++) {
  const pairs = [];
  walk(rows[r], root, pairs);
  rowPairs[r] = pairs;
}

// Header order: default sort = UTF-16 code-unit order over whole names.
const sorted = colNames.slice().sort();
const ncols = sorted.length;
// perm[insertionIndex] = position in sorted header.
const perm = new Array(ncols);
for (let i = 0; i < ncols; i++) perm[colIndex[sorted[i]]] = i;

const lines = new Array(rows.length + 1);
const header = new Array(ncols);
for (let i = 0; i < ncols; i++) header[i] = escapeField(sorted[i]);
lines[0] = header.join(',');

const cells = new Array(ncols);
for (let r = 0; r < rows.length; r++) {
  cells.fill('');
  const pairs = rowPairs[r];
  for (let i = 0; i < pairs.length; i += 2) {
    cells[perm[pairs[i]]] = pairs[i + 1];
  }
  lines[r + 1] = cells.join(',');
}

writeFileSync('/output/' + id + '.out', lines.join('\n') + '\n');
