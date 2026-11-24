// A theme without wall or capstone border colours draws exactly as it did
// before themes had them, in PNG and SVG: see themeBaseline.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { hashes } = require("./themeBaseline");
const baseline = require("./themeBaseline.json");

test("every theme draws as it did before wall and capstone border colours", () => {
  const actual = hashes();
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(baseline).sort());
  const changed = Object.keys(baseline).filter(
    (key) => actual[key] !== baseline[key],
  );
  assert.deepEqual(changed, [], `Changed: ${changed.join(", ")}`);
});
