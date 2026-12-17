[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/ruofanliu2027-cyber/makefun-json-flatten/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/ruofanliu2027-cyber/makefun-json-flatten/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

# Fastest Nested JSON Flattener to Dotted CSV

Entry for the make.fun bounty above. `main.ts` (run as `node main.ts` on
Node.js 22) imports `main.mjs`, which reads the sole `/input/<id>.in` — a JSON
array of objects — flattens nested plain objects into dotted column names,
keeps arrays as compact JSON strings, sorts all column names by UTF-16 code
units (JavaScript's default sort), and writes CSV to `/output/<id>.out` with
LF line endings. A field is quoted exactly when it contains a comma, double
quote, LF or CR, with inner quotes doubled; null and missing fields are
empty cells, and an empty object names no column.

Approach for speed: one `JSON.parse`, then a single walk per row with
column paths cached in a trie keyed by individual key segments (so repeated
shapes never rebuild or re-hash a full dotted name, and `__proto__` /
`constructor` stay ordinary names in null-prototype maps). Each row records
`[columnIndex, cell]` pairs, which are permuted into sorted-header order
and assembled with `join`.
