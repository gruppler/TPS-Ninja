// A suggested placement's outline in the primary colour: a ring of its own,
// outside the piece's border, at the piece's opacity
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString } = require("../src/index.js");
const { themes } = require("../src/themes.js");

const THEME = themes[0];
const PRIMARY = "#ff00ff";
const options = (ptn, extra = {}) => ({
  tps: "x5/x5/x5/x5/x5 1 5",
  imageSize: "xl",
  theme: {
    ...THEME,
    colors: { ...THEME.colors, primary: PRIMARY },
  },
  suggestions: [{ ptn }],
  hlSquares: false,
  ...extra,
});

const outlines = (svg) =>
  [...svg.matchAll(/<(?:path|circle)\b[^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => tag.includes(`stroke="${PRIMARY}"`));

const attr = (tag, name) =>
  Number((tag.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1]);

for (const [kind, ptn] of [
  ["flat", "c3"],
  ["wall", "Sc3"],
  ["capstone", "Cc3"],
]) {
  test(`a suggested ${kind} is outlined once`, () => {
    const found = outlines(TPStoSVGString(options(ptn)));
    assert.equal(found.length, 1);
    assert.match(found[0], /fill="none"/);
    assert.ok(attr(found[0], "stroke-width") >= 1);
  });

  test(`a suggested ${kind}'s outline is in the PNG`, () => {
    const canvas = TPStoCanvas(options(ptn));
    const { data } = canvas
      .getContext("2d")
      .getImageData(0, 0, canvas.width, canvas.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 240 && data[i + 1] < 40 && data[i + 2] > 240) count++;
    }
    assert.ok(count > 50, `${count} pixels in the primary colour`);
  });
}

test("the outline begins where the border ends", () => {
  const svg = TPStoSVGString(options("Cc3"));
  const [ring] = outlines(svg);
  const cap = [...svg.matchAll(/<circle\b[^>]*>/g)]
    .map(([tag]) => tag)
    .find(
      (tag) =>
        tag !== ring &&
        attr(tag, "cx") === attr(ring, "cx") &&
        attr(tag, "cy") === attr(ring, "cy"),
    );
  assert.ok(cap, "the capstone itself");
  assert.equal(
    attr(ring, "r") - attr(ring, "stroke-width") / 2,
    attr(cap, "r") + (attr(cap, "stroke-width") || 0) / 2,
  );
});

test("a suggested stack move has no outline", () => {
  const svg = TPStoSVGString(
    options("c3>", { tps: "x5/x5/x2,1,x2/x5/x5 1 5" }),
  );
  assert.equal(outlines(svg).length, 0);
});
