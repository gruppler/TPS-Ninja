// The highlighter's squares are those of the untransformed board, as the hl
// ply's and the drawn arrows' are: turning or flipping the board moves each
// highlight with the pieces, in PNG and SVG
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString } = require("../src");

const EMPTY = "x5/x5/x5/x5/x5 1 1";
const RED = "#ff0000";

// Where the red highlight is drawn in an SVG: the x and y of the square
// whose fill is mostly red
function highlighted(svg) {
  return [...svg.matchAll(/<(?:rect|path)\b[^>]*>/g)]
    .map(([tag]) => tag)
    .filter((tag) => {
      const fill = (tag.match(/fill="#([0-9a-f]{6})"/) || [])[1];
      if (!fill) return false;
      const [r, g, b] = [0, 2, 4].map((i) =>
        parseInt(fill.slice(i, i + 2), 16),
      );
      return r > g + 60 && r > b + 60;
    })
    .map((tag) => (tag.match(/ x="([^"]*)" y="([^"]*)"/) || []).slice(1))
    .filter((xy) => xy.length);
}

const svg = (options) => TPStoSVGString({ tps: EMPTY, ...options });

test("a highlight turns with the board", () => {
  for (const [transform, same] of [
    [[2, 0], "e5"],
    [[1, 0], "a5"],
    [[0, 1], "e1"],
  ]) {
    const turned = highlighted(svg({ transform, highlighter: { a1: RED } }));
    const plain = highlighted(svg({ highlighter: { [same]: RED } }));
    assert.equal(turned.length, 1, JSON.stringify(transform));
    assert.deepEqual(turned, plain, JSON.stringify(transform));
  }
});

test("without a transform, a highlight stays where it is", () => {
  assert.deepEqual(
    highlighted(svg({ highlighter: { a1: RED } })),
    highlighted(svg({ transform: [0, 0], highlighter: { a1: RED } })),
  );
});

test("the PNG turns a highlight with the board too", () => {
  // The middle of the bottom-left square, which is e5 turned half way
  const { x, y } = (() => {
    const [[sx, sy]] = highlighted(svg({ highlighter: { a1: RED } }));
    return { x: Number(sx) + 20, y: Number(sy) + 20 };
  })();
  const pixel = (options) => [
    ...TPStoCanvas({ tps: EMPTY, ...options }).ctx.getImageData(x, y, 1, 1)
      .data,
  ];
  const turned = pixel({ transform: [2, 0], highlighter: { e5: RED } });
  const plain = pixel({ highlighter: { a1: RED } });
  assert.deepEqual(turned, plain);
  // and a1, turned, is no longer there
  const moved = pixel({ transform: [2, 0], highlighter: { a1: RED } });
  assert.notDeepEqual(moved, plain);
});

test("the same options drawn twice draw the same, as a GIF's frames are", () => {
  const options = { tps: EMPTY, transform: [1, 0], highlighter: { a1: RED } };
  assert.equal(TPStoSVGString({ ...options }), TPStoSVGString({ ...options }));
  const shared = { ...options };
  const first = TPStoSVGString(shared);
  assert.equal(TPStoSVGString(shared), first);
});
