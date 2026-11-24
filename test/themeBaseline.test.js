// A theme without wall or capstone border colours draws exactly as it did
// before themes had them, in PNG and SVG, on a machine that renders as the one
// that made the reference did: see themeBaseline.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canary, environment, hashes } from "./themeBaseline.js";

const fixture = JSON.parse(
  readFileSync(new URL("./themeBaseline.json", import.meta.url), "utf8"),
);

test("every theme draws as it did before wall and capstone border colours", (t) => {
  const here = canary();
  if (here.svg !== fixture.canary.svg || here.png !== fixture.canary.png) {
    const made = JSON.stringify(fixture.madeWith);
    const now = JSON.stringify(environment());
    t.skip(
      `this machine renders differently from the one that made the reference ` +
        `(made with ${made}, running ${now}). Regenerating it with ` +
        `node test/themeBaseline.js replaces the reference made at commit ` +
        `${fixture.commit}: do it from a checkout of that commit. ` +
        `themeFallback.test.js still proves the fallbacks here.`,
    );
    return;
  }
  const actual = hashes();
  assert.deepEqual(
    Object.keys(actual).sort(),
    Object.keys(fixture.hashes).sort(),
  );
  const changed = Object.keys(fixture.hashes).filter(
    (key) => actual[key] !== fixture.hashes[key],
  );
  assert.deepEqual(changed, [], `Changed: ${changed.join(", ")}`);
});
