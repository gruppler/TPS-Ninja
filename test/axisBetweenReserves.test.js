// In vertical layout with the unplayed pieces and the large axis labels, the
// x-axis letters sit directly under the board, between it and the reserve
// panel, which is a rounded rectangle of its own; everything on the panel
// moves down with it. Every other configuration draws as it did: see
// axisBetweenReserves.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TPStoCanvas, TPStoSVGString } from "../src/index.js";
import themes from "../src/themes.js";
import { canary } from "./themeBaseline.js";
import { CHANGED, cases, hashes, sizes } from "./axisBetweenReserves.js";

const fixture = JSON.parse(
  readFileSync(new URL("./axisBetweenReserves.json", import.meta.url), "utf8"),
);
const classic = themes.find((t) => t.id === "classic");

// No header, so that the board's top is the padding
const BARE = { turnIndicator: false, moveNumber: false };

const attrs = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );
const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);

// The bounding box of a path's points
function pathBox(d) {
  const n = numbers(d);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  return {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  };
}

// A path's corners are rounded where each curve's control point isn't its end
const hasFourRoundCorners = (d) => {
  const curves = [...d.matchAll(/Q([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)/g)];
  return (
    curves.length === 4 &&
    curves.every(([, cx, cy, x, y]) => cx !== x || cy !== y)
  );
};

function geometry(svg) {
  const backing = attrs(svg.match(/<rect [^>]*crispEdges[^>]*>/)[0]);
  const board = {
    left: +backing.x,
    top: +backing.y,
    right: +backing.x + +backing.width,
    bottom: +backing.y + +backing.height,
  };
  const padding = board.top;
  const axisSize = board.left - padding;
  const panelTag = svg.match(
    new RegExp(`<path d="([^"]*)" fill="${classic.colors.board3}"/>`),
  );
  // The large axis labels, which have a shadow of their own
  const texts = [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)]
    .map(([, a, text]) => ({ ...attrs(`<t ${a}>`), text }))
    .filter(({ filter }) => filter === "url(#axisLabelShadow)");
  const height = +attrs(svg.match(/<svg [^>]*>/)[0]).height;
  return {
    board,
    padding,
    axisSize,
    height,
    // Where the panel belongs: the letters' height below the board, to the
    // padding at the image's foot
    expected: {
      left: board.left,
      right: board.right,
      top: board.bottom + axisSize,
      bottom: height - padding,
    },
    panelD: panelTag[1],
    panel: pathBox(panelTag[1]),
    letters: texts.filter(({ text }) => /^[a-h]$/.test(text)),
    digits: texts.filter(({ text }) => /^[1-8]$/.test(text)),
    // Everything after the board's last square: on these positions with no
    // suggestions, the reserve pieces and their rings
    reserve: svg
      .slice(svg.lastIndexOf("crispEdges"))
      .split(/(?=<(?:path|circle) )/)
      .slice(1)
      .map((tag) => {
        const a = attrs(tag);
        if (tag.startsWith("<circle")) {
          const [cx, cy, r] = [+a.cx, +a.cy, +a.r];
          return {
            box: { left: cx - r, right: cx + r, top: cy - r, bottom: cy + r },
            fill: a.fill,
          };
        }
        return { box: pathBox(a.d), fill: a.fill };
      }),
  };
}

const inside = (inner, outer) =>
  inner.left >= outer.left &&
  inner.right <= outer.right &&
  inner.top >= outer.top &&
  inner.bottom <= outer.bottom;

for (const [key, options] of cases([["vertical", CHANGED]])) {
  const base = { ...options, ...BARE };

  test(`SVG, ${key}: the letters lie between the board and the panel`, () => {
    const svg = TPStoSVGString({ ...base });
    const g = geometry(svg);
    assert.ok(g.axisSize > 0);
    assert.deepEqual(g.panel, g.expected);
    assert.ok(hasFourRoundCorners(g.panelD), `panel: ${g.panelD}`);
    assert.ok(g.letters.length > 0);
    for (const { y } of g.letters) {
      assert.ok(
        +y > g.board.bottom && +y < g.panel.top,
        `letter at ${y}, board ${g.board.bottom}, panel ${g.panel.top}`,
      );
    }
    // The numbers stay beside the board
    for (const { x, y } of g.digits) {
      assert.ok(+x < g.board.left);
      assert.ok(+y > g.board.top && +y < g.board.bottom);
    }
  });

  test(`SVG, ${key}: the reserve pieces lie inside the panel`, () => {
    const g = geometry(TPStoSVGString({ ...base }));
    assert.ok(g.reserve.length > 0);
    for (const { box } of g.reserve) {
      assert.ok(
        inside(box, g.expected),
        JSON.stringify({ box, ...g.expected }),
      );
    }
  });

  if (options.hlPieces) {
    test(`SVG, ${key}: the ring on a reserve piece lies inside the panel`, () => {
      const g = geometry(TPStoSVGString({ ...base }));
      const rings = g.reserve.filter(
        ({ fill }) => fill === classic.colors.primary,
      );
      assert.ok(rings.length > 0, "no ring");
      for (const { box } of rings) {
        assert.ok(inside(box, g.expected));
      }
    });
  }

  if (options.boardEvalBar) {
    test(`SVG, ${key}: the evaluation tint is the panel's rectangle`, () => {
      const svg = TPStoSVGString({ ...base });
      const g = geometry(svg);
      const clip = svg.match(/<clipPath id="evalBarClip"><path d="([^"]*)"/)[1];
      assert.equal(clip, g.panelD);
      assert.deepEqual(pathBox(clip), g.expected);
      const tint = svg
        .match(/<g clip-path="url\(#evalBarClip\)">(.*?)<\/g>/)[1]
        .match(/<rect [^>]*>/g)
        .map(attrs);
      assert.ok(tint.length > 0);
      for (const r of tint) {
        assert.ok(+r.y >= g.expected.top, `tint at ${r.y}`);
        assert.ok(+r.y + +r.height <= g.expected.bottom);
      }
    });
  }

  test(`PNG, ${key}: the letters' band is background, the panel below it`, () => {
    const canvas = TPStoCanvas({ ...base, boardEvalBar: false });
    const g = geometry(TPStoSVGString({ ...base, boardEvalBar: false }));
    assert.equal(canvas.width, g.board.right + g.padding);
    const ctx = canvas.getContext("2d");
    const pixel = (x, y) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)];
    const hex = (color) =>
      [1, 3, 5].map((k) => parseInt(color.substr(k, 2), 16));
    // Clear of the letters, centred in their columns, and of the pieces
    const x = g.board.left + 5;
    const y = g.board.bottom + Math.round(g.axisSize / 2);
    assert.deepEqual(pixel(x, y), hex(classic.colors.secondary));
    assert.deepEqual(pixel(x, y + g.axisSize), hex(classic.colors.board3));
  });
}

// The canvas sizes are the ones recorded before the change
test("PNG: the image is the size it was", () => {
  assert.deepEqual(sizes(), fixture.sizes);
});

test("every other configuration draws as it did", (t) => {
  const here = canary();
  if (here.svg !== fixture.canary.svg || here.png !== fixture.canary.png) {
    t.skip(
      "this machine renders differently from the one that made the hashes",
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
