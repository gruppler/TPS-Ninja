// The pieces the last ply moved, outlined with hlPieces: each gets a ring of
// the primary colour in place of its border, as wide as the border (or the
// thinnest border, when the theme draws none) and where the border is, with
// the fill inside it, all with corners concentric with an unringed piece's
// fill
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString } = require("../src");
const { themes } = require("../src/themes");
const { getPieceRing, getPieceStrokeWidth } = require("../src/drawUtils");

// A stack spread over three squares, a capstone landing on top of c6's stack
const SPREAD = {
  tps: "1,1,2,1,1,2/2,1,x,2,1,1/2,221,212,1,1S,1/1,x,12221C,112S,112S,x/1,2112C,x,12,2S,11212/2,2,2,1,1,1 1 40",
  ply: "5c3+113",
  rings: 5,
};
// A stack topped by a standing stone spread onto two stacks
const WALL = {
  tps: "x6/x2,2,x3/x2,12,x3/x2,2121S,x3/x,1,x,2C,x2/x6 1 10",
  ply: "3c3+12",
  rings: 3,
};

// The square size of an "md" image of a 6x6 board
const SQUARE = 2 * Math.round((48 * 5) / 6);

const theme = (id, borderWidth) => {
  const t = JSON.parse(JSON.stringify(themes.find((t) => t.id === id)));
  if (borderWidth !== undefined) {
    t.id += "-" + borderWidth;
    t.vars["piece-border-width"] = borderWidth;
  }
  return t;
};
const THEMES = [
  ["classic", theme("classic")],
  ["paper", theme("paper")],
  ["no border", theme("classic", 0)],
];

const options = (position, theme, extra = {}) => ({
  tps: position.tps,
  ply: position.ply,
  hlPieces: true,
  theme: JSON.stringify(theme),
  ...extra,
});

const attrs = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );

// The piece shapes of an SVG in drawing order, each with the extent of its
// geometry (before stroking), in its group's frame, and the group's transform
function shapes(svg) {
  const result = [];
  const groups = [];
  for (const [tag] of svg.matchAll(/<\/?(g|path|circle)\b[^>]*>/g)) {
    if (tag.startsWith("</g")) {
      groups.pop();
      continue;
    }
    const a = attrs(tag);
    if (tag.startsWith("<g")) {
      if (!tag.endsWith("/>")) groups.push(a.transform || "");
      continue;
    }
    let box;
    let radius = null;
    if (tag.startsWith("<circle")) {
      const [cx, cy, r] = [a.cx, a.cy, a.r].map(Number);
      box = { left: cx - r, top: cy - r, right: cx + r, bottom: cy + r };
    } else {
      const nums = [...a.d.matchAll(/-?[\d.]+/g)].map(Number);
      const xs = nums.filter((n, i) => i % 2 === 0);
      const ys = nums.filter((n, i) => i % 2 === 1);
      box = {
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
      };
      // The path starts at the end of the top left corner
      radius = nums[0] - box.left;
    }
    result.push({
      transform: groups.join(" "),
      fill: a.fill,
      stroke: a.stroke,
      strokeWidth: Number(a["stroke-width"] || 0),
      box,
      radius,
    });
  }
  return result;
}

const grow = (box, by) => ({
  left: box.left - by,
  top: box.top - by,
  right: box.right + by,
  bottom: box.bottom + by,
});

// The rings in an SVG, each with the piece it was drawn on and its layers:
// the ring and the fill inside it
function rings(svg, primary) {
  const all = shapes(svg);
  return all
    .map((shape, i) => ({ shape, i }))
    .filter(({ shape }) => shape.fill === primary)
    .map(({ i }) => ({ piece: all[i - 1], ring: all[i], fill: all[i + 1] }));
}

const SIDES = ["left", "top", "right", "bottom"];
const expectBox = (box, expected, what) =>
  SIDES.forEach((side) =>
    assert.ok(
      Math.abs(box[side] - expected[side]) < 0.01,
      `${what} ${side}: ${box[side]}, expected ${expected[side]}`,
    ),
  );
const expectClose = (actual, expected, what) =>
  assert.ok(
    Math.abs(actual - expected) < 0.01,
    `${what}: ${actual}, expected ${expected}`,
  );

for (const [name, t] of THEMES) {
  for (const position of [SPREAD, WALL]) {
    test(`SVG, ${name}, ${position.ply}: a ring on each piece, at its edge`, () => {
      const svg = TPStoSVGString(options(position, t));
      const found = rings(svg, t.colors.primary);
      assert.equal(found.length, position.rings);
      const pieceRadius = Math.round(SQUARE * 0.05);
      const thinnest = Math.max(1, getPieceStrokeWidth(1, SQUARE));
      for (const { piece, ring, fill } of found) {
        // Drawn over its piece, in the same place, with no shadow of its own
        assert.notEqual(piece.fill, "none");
        for (const layer of [ring, fill]) {
          assert.equal(layer.transform, piece.transform);
          assert.equal(layer.stroke, undefined);
        }
        const s = piece.strokeWidth;
        // The border, where the theme draws one, is the ring's colour: none
        // of the border's own colour is left
        if (s) assert.equal(piece.stroke, t.colors.primary);
        // The ring lies where the border is, or inside the piece's edge
        const edge = grow(piece.box, s / 2);
        expectBox(ring.box, edge, "ring");
        // As wide as the border, or the thinnest border, but leaving a third
        // of a standing stone
        const outer = edge.right - edge.left;
        const width = Math.min(
          s || thinnest,
          piece.transform ? outer / 3 : Infinity,
        );
        // The fill meets the ring
        assert.equal(fill.fill, piece.fill);
        expectBox(fill.box, grow(edge, -width), "fill");
        if (s && width === s) {
          // Exactly the border's inner edge
          expectBox(fill.box, grow(piece.box, -s / 2), "fill at border");
        }
        // Corners concentric with the fill's, which an unringed piece has
        if (piece.radius !== null) {
          const fillRadius = Math.max(0, pieceRadius - s / 2);
          expectClose(fill.radius, fillRadius, "fill corner");
          expectClose(ring.radius, fillRadius + width, "ring corner");
          expectClose(piece.radius + s / 2, ring.radius, "piece corner");
          // With a border, the same outer corners as an unringed piece
          if (s && width === s) {
            expectClose(piece.radius, pieceRadius, "unringed corner");
          }
        }
      }
    });

    test(`PNG, ${name}, ${position.ply}: nothing drawn outside the ply's pieces`, () => {
      const plain = TPStoCanvas(
        options(position, t, { hlPieces: false, hlSquares: false }),
      );
      const ringed = TPStoCanvas(options(position, t));
      assert.equal(plain.width, ringed.width);
      const a = plain
        .getContext("2d")
        .getImageData(0, 0, plain.width, plain.height).data;
      const b = ringed
        .getContext("2d")
        .getImageData(0, 0, plain.width, plain.height).data;
      // Where the ply's pieces are, from the SVG, which is laid out alike
      const svg = TPStoSVGString(options(position, t));
      const pieces = rings(svg, t.colors.primary).map(({ piece }) => {
        const m = piece.transform.match(
          /translate\(([-\d.]+),([-\d.]+)\) rotate\(([-\d.]+)\)/,
        );
        return {
          box: grow(piece.box, piece.strokeWidth / 2 + 1),
          frame: m ? m.slice(1).map(Number) : [0, 0, 0],
        };
      });
      const inside = (x, y) =>
        pieces.some(({ box, frame: [tx, ty, deg] }) => {
          const r = (-deg * Math.PI) / 180;
          const dx = x - tx;
          const dy = y - ty;
          const lx = dx * Math.cos(r) - dy * Math.sin(r);
          const ly = dx * Math.sin(r) + dy * Math.cos(r);
          return (
            lx >= box.left &&
            lx <= box.right &&
            ly >= box.top &&
            ly <= box.bottom
          );
        });
      let changed = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) {
          changed++;
          const x = ((i / 4) % plain.width) + 0.5;
          const y = Math.floor(i / 4 / plain.width) + 0.5;
          // Outside a piece, only its shadow may change, following its
          // rounder corners: none of the ring's color shows there
          if (!inside(x, y)) {
            const primary = t.colors.primary;
            const rgb = [1, 3, 5].map((k) =>
              parseInt(primary.substr(k, 2), 16),
            );
            const towardPrimary = [0, 1, 2].some(
              (c) =>
                Math.abs(b[i + c] - rgb[c]) < Math.abs(a[i + c] - rgb[c]) - 8,
            );
            assert.ok(
              !towardPrimary,
              `pixel ${x},${y} outside the ply's pieces took the ring's color`,
            );
          }
        }
      }
      assert.ok(changed > 0, "nothing was ringed");
    });
  }
}

test("a ring is as wide as the border, or the thinnest border", () => {
  for (const strokeWidth of [1, 2, 4]) {
    assert.equal(
      getPieceRing(160, strokeWidth, 8, 30).piece.width,
      strokeWidth,
    );
  }
  // Without a border, a piece-border-width of 1's, and at least 1px
  assert.equal(
    getPieceRing(160, 0, 8, 30).piece.width,
    getPieceStrokeWidth(1, 160),
  );
  assert.equal(getPieceRing(24, 0, 1, 30).piece.width, 1);
});

test("a ring has no layer of the border's colour", () => {
  for (const strokeWidth of [0, 2]) {
    const ring = getPieceRing(160, strokeWidth, 8, 30);
    for (const { layers } of [ring.piece, ring.wall]) {
      assert.deepEqual(
        layers.map(({ color }) => color),
        ["primary", "fill"],
      );
    }
  }
});

test("a standing stone keeps a third of its width unringed", () => {
  for (const [squareSize, strokeWidth, wallSize] of [
    [160, 2, 30],
    [40, 1, 8],
    [20, 0, 4],
  ]) {
    const { width } = getPieceRing(
      squareSize,
      strokeWidth,
      Math.round(squareSize * 0.05),
      wallSize,
    ).wall;
    const outer = wallSize + strokeWidth;
    assert.ok(outer - 2 * width >= outer / 3 - 1e-9);
  }
});

// The squares' highlight: an SVG's count of the primary colour's square
// highlights is not ours to parse, so compare whole drawings
const svgOf = (extra) =>
  TPStoSVGString(options(SPREAD, theme("classic"), extra));
const pngOf = (extra) =>
  TPStoCanvas(options(SPREAD, theme("classic"), extra))
    .toBuffer("image/png")
    .toString("base64");

test("hlPieces alone outlines the pieces instead of highlighting the squares", () => {
  for (const draw of [svgOf, pngOf]) {
    assert.equal(draw({}), draw({ hlSquares: false }));
    assert.notEqual(draw({}), draw({ hlPieces: false }));
  }
});

test("hlSquares given with hlPieces shows both", () => {
  for (const draw of [svgOf, pngOf]) {
    for (const on of [true, "true"]) {
      const both = draw({ hlSquares: on });
      // not the pieces alone, nor the squares alone
      assert.notEqual(both, draw({}));
      assert.notEqual(both, draw({ hlPieces: false, hlSquares: true }));
    }
    assert.equal(draw({ hlSquares: undefined }), draw({}));
  }
});

test("both highlights survive options sanitized twice", () => {
  const once = options(SPREAD, theme("classic"), { hlSquares: true });
  const first = TPStoSVGString(once);
  assert.equal(TPStoSVGString(once), first);
});
