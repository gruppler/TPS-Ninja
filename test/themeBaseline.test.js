// A theme without wall or capstone border colours draws exactly as it did
// before themes had them, in PNG and SVG: see themeBaseline.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hashes } from "./themeBaseline.js";

const baseline = JSON.parse(
  readFileSync(new URL("./themeBaseline.json", import.meta.url), "utf8"),
);

test("every theme draws as it did before wall and capstone border colours", () => {
  const actual = hashes();
  assert.deepEqual(Object.keys(actual).sort(), Object.keys(baseline).sort());
  const changed = Object.keys(baseline).filter(
    (key) => actual[key] !== baseline[key],
  );
  assert.deepEqual(changed, [], `Changed: ${changed.join(", ")}`);
});
