// On any machine: a theme without wall or capstone border colours draws
// exactly as the same theme with them written out as their fallbacks, the
// special and border colours, in PNG (bytes) and SVG (string)
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { cases, renderPNG, renderSVG } = require("./themeBaseline");

const withFallbacks = (theme) => {
  const colors = { ...theme.colors };
  for (const player of [1, 2]) {
    colors[`player${player}wall`] = colors[`player${player}special`];
    colors[`player${player}capborder`] = colors[`player${player}border`];
  }
  return { ...theme, colors };
};

for (const [key, theme, options] of cases()) {
  test(`${key}: draws as with its fallbacks written out`, () => {
    const written = withFallbacks(theme);
    assert.equal(renderSVG(theme, options), renderSVG(written, options));
    assert.ok(
      renderPNG(theme, options).equals(renderPNG(written, options)),
      "PNG bytes differ",
    );
  });
}
