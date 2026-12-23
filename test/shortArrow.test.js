// A suggested stack move's pickup triangle (behind the pickup count, where
// the arrow leaves) on a short arrow: one square long, and shortened again
// because it's drawn from, or to, the top of a tall stack. The triangle
// keeps its size and shape, and the arrowhead is drawn over it, so the tip
// that reaches into the arrowhead doesn't show through it. The line never
// begins past the arrowhead's base: where it would, it's the dot its round
// ends make there, so that nothing but the count shows in the arrowhead.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString } = require("../src");

// A stack of six on c2 and a stack of two on c3, with c4 empty
const TPS = "x6/x6/x2,1,x3/x2,12,x3/x2,121212,x3/x6 1 10";

const IMAGE_SIZE = "xl";
// The square size of an "xl" image of a 6x6 board
const SQUARE = 2 * Math.round((192 * 5) / 6);

const options = (ptn) => ({
  tps: TPS,
  imageSize: IMAGE_SIZE,
  suggestions: [{ ptn }],
});

const numbers = (s) => [...s.matchAll(/-?[\d.]+/g)].map(Number);

// The arrow of the only suggestion drawn: its arrowhead and pickup triangle
// (each with its tip, the middle of its base, and its place in the drawing
// order) and its lines
function arrow(ptn) {
  const svg = TPStoSVGString(options(ptn));
  const polygons = [...svg.matchAll(/<polygon points="([^"]*)"/g)].map(
    ([, points], order) => {
      const [tipX, tipY, lx, ly, rx, ry] = numbers(points);
      return {
        order,
        tip: { x: tipX, y: tipY },
        base: { x: (lx + rx) / 2, y: (ly + ry) / 2 },
        halfWidth: Math.hypot(lx - rx, ly - ry) / 2,
      };
    },
  );
  assert.equal(polygons.length, 2, "an arrowhead and a pickup triangle");
  // The arrow's lines end at the arrowhead's base
  const ends = (line) => polygons.find((p) => p.base.y === line.y2);
  const lines = [...svg.matchAll(/<line\b[^>]*>/g)]
    .map(([tag]) =>
      Object.fromEntries(
        [...tag.matchAll(/\b(x1|y1|x2|y2)="([^"]*)"/g)].map(([, k, v]) => [
          k,
          Number(v),
        ]),
      ),
    )
    .filter(ends);
  assert.ok(lines.length, "the arrow's lines end at the arrowhead's base");
  const head = ends(lines[0]);
  const dots = [...svg.matchAll(/<circle\b[^>]*>/g)].map(([tag]) =>
    Object.fromEntries(
      [...tag.matchAll(/\b(cx|cy|r)="([^"]*)"/g)].map(([, k, v]) => [
        k,
        Number(v),
      ]),
    ),
  );
  return { head, pickup: polygons.find((p) => p !== head), lines, dots };
}

// Which way the arrow points on the image (all of these are vertical)
const direction = ({ head }) => Math.sign(head.tip.y - head.base.y);
// How far a point lies along the arrow, from another
const along = (a, point, from) => (point.y - from.y) * direction(a);
const length = (triangle) => Math.abs(triangle.tip.y - triangle.base.y);

const EPSILON = 1e-6;

const SHORT = [
  ["up from the top of a tall stack", "3c2+"],
  ["down onto a tall stack", "2c3-"],
];

for (const [name, ptn] of SHORT) {
  test(`a short arrow ${name} keeps its whole pickup triangle, under its arrowhead`, () => {
    const a = arrow(ptn);
    assert.ok(
      Math.abs(length(a.pickup) - SQUARE * 0.2) < EPSILON,
      "the pickup triangle is as long as on any arrow",
    );
    assert.ok(Math.abs(a.pickup.halfWidth - SQUARE * 0.1) < EPSILON);

    // Its tip reaches into the arrowhead, which is drawn after it and is at
    // least as wide there
    const into = along(a, a.pickup.tip, a.head.base);
    assert.ok(into > 0, "the pickup triangle's tip is past the base");
    assert.ok(into <= length(a.head), "but not past the arrowhead's tip");
    assert.ok(
      a.pickup.order < a.head.order,
      "the arrowhead is drawn over the pickup triangle",
    );

    // The line has no length here, so it's drawn as the dot its round ends
    // make (a canvas in a browser draws nothing for such a line), which
    // clears the arrowhead's border from behind the count
    assert.ok(
      a.dots.some(
        (dot) =>
          dot.cx === a.head.base.x &&
          dot.cy === a.head.base.y &&
          Math.abs(dot.r - SQUARE * 0.04) < EPSILON,
      ),
      "a dot as wide as the line, at the arrowhead's base",
    );

    for (const line of a.lines) {
      assert.ok(
        along(a, a.head.base, { y: line.y1 }) >= -EPSILON,
        "the line begins past the arrowhead's base",
      );
    }
  });

  test(`a short arrow ${name} shows none of its pickup triangle's border on its arrowhead in a PNG`, () => {
    const a = arrow(ptn);
    const canvas = TPStoCanvas(options(ptn));
    const ctx = canvas.getContext("2d");
    const pixel = (along, across) =>
      [
        ...ctx.getImageData(
          Math.round(a.head.base.x + across),
          Math.round(a.head.base.y + along * direction(a)),
          1,
          1,
        ).data,
      ].join();

    // The arrowhead's fill, on its axis beyond the line's end
    const fill = pixel(SQUARE * 0.1, 0);
    // Along the pickup triangle's edges where they lie on the arrowhead,
    // clear of the line: they're half as far from the axis as from the tip
    const into = along(a, a.pickup.tip, a.head.base);
    let checked = 0;
    for (let back = SQUARE * 0.11; back < into - 2; back++) {
      for (const side of [-1, 1]) {
        assert.equal(
          pixel(into - back, (side * back) / 2),
          fill,
          `the pickup triangle's edge shows ${back} from its tip`,
        );
        checked++;
      }
    }
    assert.ok(checked, "some of the edge lies on the arrowhead");

    // And none of the arrowhead's own border beside the count's digit,
    // within the line's width
    for (const side of [-1, 1]) {
      for (let px = -3; px <= 3; px++) {
        assert.equal(
          pixel(px, side * SQUARE * 0.033),
          fill,
          "the arrowhead's border crosses the count",
        );
      }
    }
  });
}

test("an arrow with room has the same pickup triangle, short of its arrowhead", () => {
  // Two squares, from the top of the stack of two
  const a = arrow("2c3+");
  assert.ok(Math.abs(length(a.pickup) - SQUARE * 0.2) < EPSILON);
  assert.ok(along(a, a.pickup.tip, a.head.base) < 0);
});
