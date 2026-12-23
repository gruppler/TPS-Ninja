// In vertical layout with the unplayed pieces and the large axis labels, the
// x-axis letters sit directly under the board, between it and the reserve
// panel, which is a rounded rectangle of its own; everything on the panel
// moves down with it. The gap between board and panel is the letters' height
// plus the padding, with the letters centred in it by their line box, as the
// row numbers are in their band. Every other configuration draws as it did:
// see axisBetweenReserves.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { TPStoCanvas, TPStoSVGString } = require("../src/index");
const { themes } = require("../src/themes");
const { canary } = require("./themeBaseline");
const { CHANGED, cases, hashes, sizes } = require("./axisBetweenReserves");

const fixture = JSON.parse(
  readFileSync(
    require("node:path").join(__dirname, "axisBetweenReserves.json"),
    "utf8",
  ),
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
    fontSize: +attrs(svg.match(/<text [^>]*axisLabelShadow[^>]*>/)[0])[
      "font-size"
    ],
    // Where the panel belongs: the letters' height plus the padding below the
    // board, to the padding at the image's foot
    expected: {
      left: board.left,
      right: board.right,
      top: board.bottom + axisSize + padding,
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
    // The middle of the gap, with no raise
    const y = (g.board.bottom + g.panel.top) / 2;
    for (const letter of g.letters) {
      assert.ok(
        Math.abs(+letter.y - y) < 0.01,
        `letter at ${letter.y}, want ${y}`,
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
    // Clear of the letters, and of the panel's corner
    const x = g.board.left + 24;
    const top = g.board.bottom + g.axisSize + g.padding;
    assert.deepEqual(pixel(x, top - 2), hex(classic.colors.secondary));
    assert.deepEqual(pixel(x, top + 2), hex(classic.colors.board3));
  });

  test(`PNG, ${key}: the letter b has equal space above and below`, () => {
    const canvas = TPStoCanvas({ ...base, boardEvalBar: false });
    const g = geometry(TPStoSVGString({ ...base, boardEvalBar: false }));
    const ctx = canvas.getContext("2d");
    const gap = g.axisSize + g.padding;
    assert.equal(g.expected.top - g.board.bottom, gap);
    const size = key.startsWith("8x8") ? 8 : 5;
    const width = Math.round((g.board.right - g.board.left) / size);
    // Column b's band: its letter has no descender, so the space above and
    // below its ink is the line box's centring, undisturbed
    const { data } = ctx.getImageData(
      g.board.left + width,
      g.board.bottom,
      width,
      gap,
    );
    const bg = [1, 3, 5].map((k) =>
      parseInt(classic.colors.secondary.substr(k, 2), 16),
    );
    // The letter's ink: pixels clearly different from the background
    const rows = [];
    for (let row = 0; row < gap; row++) {
      for (let col = 0; col < width; col++) {
        const i = (row * width + col) * 4;
        if ([0, 1, 2].some((c) => Math.abs(data[i + c] - bg[c]) > 100)) {
          rows.push(row);
        }
      }
    }
    assert.ok(rows.length > 0, "no ink");
    const above = Math.min(...rows);
    const below = gap - 1 - Math.max(...rows);
    assert.ok(Math.abs(above - below) <= 1, `above ${above}, below ${below}`);
    if (key.startsWith("5x5")) {
      const want = g.padding ? 15 : 9;
      assert.ok(
        Math.abs(above - want) <= 1,
        `above ${above}, below ${below}, want ${want}`,
      );
    }
  });
}

// The canvas sizes are the ones recorded at the start, plus the padding the
// gap gained
test("PNG: the image is as tall as it was, plus the padding", () => {
  const actual = sizes();
  assert.deepEqual(Object.keys(actual), Object.keys(fixture.sizes));
  for (const [key, options] of cases([["changed", CHANGED]])) {
    const [width, height] = fixture.sizes[key];
    const { padding } = geometry(TPStoSVGString({ ...options, ...BARE }));
    assert.equal(actual[key][0], width, key);
    assert.equal(actual[key][1], height + padding, key);
  }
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
