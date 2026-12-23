// The vertical layout's Full style (verticalLayoutStyle: "full"): the image
// laid out as PTN Ninja's 2D board draws the vertical layout under its
// Vertical Layout Style Full. Compact, the default, draws as before
// (themeBaseline.test.js, axisBetweenReserves.test.js).
//
// Full's proportions, in squares and ems, each from PTN Ninja's code (paths
// under its src/, lines as of board-views f88e85f1):
// - The panel under the board is 1.75 squares deep:
//   components/board/boardSize.js:18 `UNPLAYED = 1.75`, which
//   components/board/Board.vue:923 gives the panel under Full
//   (`reserveDepth`: `this.board3D || this.fullLayout ? UNPLAYED : 1`).
// - The numbers' column is 1.5 em, under Full as under Compact:
//   components/board/boardSize.js:17 `AXIS = 1.5` (the image's axis size,
//   round(1.5 em)), the 2D board's `.y-axis` column (Board.vue:4851
//   `width: calc(#{$axis-size} * ...)`), which `.layout-full` leaves alone.
//   So the image's band beside the board, and the numbers in it, are
//   Compact's.
// - The gap between the board and the panel (the letters' band) is as tall
//   as the 3D board's frame band for the numbers is wide, never less than
//   the 2D board's own 2 em: utils/frameBands.js:56 `settled` (its extra on
//   top of the 2 em, solved for the gap reaching the band; Board.vue:932
//   `ownGapFrame`), components/board/Board.vue:356 `GAP_EM = 2` and :4434
//   `$gap-rows: 2`. That frame band is the column and as much past it as
//   lies between the widest number and the board, trimmed to the frame's
//   margin, but no narrower than the margin less the column:
//   utils/frameBands.js:34 `even` and :40 `rankMargin`, as
//   scene3d/layout.js:329 `withLabels` has it (`beside = even(margin, left,
//   left - rank)`). The margin is 0.3 of a square: scene3d/dimensions.js:46
//   `FRAME_MARGIN = 0.3`. It sets the gap's height only.
// - The letters are centred in the gap by their ink: the baseline half a
//   letter-with-an-ascender's height below the gap's middle:
//   utils/letterInk.js:13 (the ink of "b") and components/board/Board.vue:4820
//   (the strut `calc(0.5em + var(--axis-ink) * 0.5em)` under the middle).
// - Each player's reserve in a line of its own across the panel, player 2's
//   0.75 of a square below player 1's: components/board/Piece.vue:384 and
//   :437 (`y = 100 + 75 * (this.stackColor === 2)`, in % of a square).
// - Each line runs from its left end to its capstones at the right (Craig,
//   2026-12-10: "They should be on the right side").
//
// PTN Ninja's frame margin is also bounded by the room round its board in
// the window (frameBands.js `frameMargin`); an image has no window, so the
// margin is the whole 0.3 of a square.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createCanvas } from "canvas";
import { TPStoCanvas, TPStoSVGString } from "../src/index.js";
import { sanitizeOptions } from "../src/options.js";
import { computeCanvasDimensions } from "../src/drawUtils.js";
import { Board } from "../src/Board.js";
import { parseTheme } from "../src/parseTheme.js";
import themes from "../src/themes.js";
import { canary } from "./themeBaseline.js";
import { POSITIONS } from "./axisBetweenReserves.js";
import { BARE, FULL, LAYOUTS, cases, hashes } from "./verticalLayoutStyle.js";

const fixture = JSON.parse(
  readFileSync(new URL("./verticalLayoutStyle.json", import.meta.url), "utf8"),
);
const classic = themes.find((t) => t.id === "classic");

// PTN Ninja's values (see above)
const PTN = {
  UNPLAYED: 1.75, // components/board/boardSize.js:18
  AXIS: 1.5, // components/board/boardSize.js:17
  FRAME_MARGIN: 0.3, // scene3d/dimensions.js:46
  GAP_EM: 2, // components/board/Board.vue:356
};
// utils/frameBands.js:34
const even = (margin, band, inside) =>
  Math.max(Math.min(inside, margin), margin - band);

const attrs = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );
const numbers = (d) => d.match(/-?[\d.]+/g).map(Number);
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

function geometry(svg) {
  const backing = attrs(svg.match(/<rect [^>]*crispEdges[^>]*>/)[0]);
  const board = {
    left: +backing.x,
    top: +backing.y,
    right: +backing.x + +backing.width,
    bottom: +backing.y + +backing.height,
  };
  const panelTag = svg.match(
    new RegExp(`<path d="([^"]*)" fill="${classic.colors.board3}"/>`),
  );
  const texts = [...svg.matchAll(/<text ([^>]*)>([^<]*)<\/text>/g)].map(
    ([, a, text]) => ({ ...attrs(`<t ${a}>`), text }),
  );
  const labels = texts.filter(
    ({ filter }) => filter === "url(#axisLabelShadow)",
  );
  const { width, height } = attrs(svg.match(/<svg [^>]*>/)[0]);
  return {
    board,
    width: +width,
    height: +height,
    texts,
    panelD: panelTag && panelTag[1],
    panel: panelTag && pathBox(panelTag[1]),
    fontSize: labels.length ? +labels[0]["font-size"] : null,
    letters: labels.filter(({ text }) => /^[a-h]$/.test(text)),
    digits: labels.filter(({ text }) => /^[1-8]$/.test(text)),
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

// Text measured as the renderers measure it
const measure = (font, text) => {
  const ctx = createCanvas(1, 1).getContext("2d");
  ctx.font = font;
  return ctx.measureText(text);
};

// Full's bands, worked out in squares from PTN's values alone
function expected(size, fontSize, square) {
  const em = fontSize / square;
  const font = `${fontSize}px sans`;
  const rank =
    Math.max(
      ...Array.from(
        { length: size },
        (_, i) => measure(font, String(i + 1)).width,
      ),
    ) / square;
  const column = Math.round(PTN.AXIS * fontSize) / square;
  const beside = even(PTN.FRAME_MARGIN, column, column - rank);
  const band = column + beside;
  return {
    depth: PTN.UNPLAYED,
    column,
    band,
    gap: Math.max(band, PTN.GAP_EM * em),
    rank,
  };
}

const sizeOf = (key) => (key.startsWith("8x8") ? 8 : 5);
const near = (a, b, tolerance, label) =>
  assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a}, want ${b}`);

test("verticalLayoutStyle is compact unless it is full", () => {
  const style = (value) =>
    sanitizeOptions(value === undefined ? {} : { verticalLayoutStyle: value })
      .verticalLayoutStyle;
  assert.equal(style(undefined), "compact");
  assert.equal(style("compact"), "compact");
  assert.equal(style("full"), "full");
  assert.equal(style("Full"), "full");
  assert.equal(style("tall"), "compact");
  assert.equal(style(true), "compact");
  assert.equal(style(""), "compact");
});

for (const [position, options] of POSITIONS) {
  const size = sizeOf(position);

  for (const padding of [true, false]) {
    const key = `${position}, ${padding ? "padding" : "no padding"}`;
    const base = { ...options, ...BARE, ...FULL, padding };

    test(`Full, ${key}: the panel, the gap and the bands in squares`, () => {
      const g = geometry(TPStoSVGString({ ...base }));
      const square = (g.board.right - g.board.left) / size;
      const px = 1 / square;
      const want = expected(size, g.fontSize, square);
      const pad = padding ? Math.round(g.fontSize * 0.5) : 0;

      // The panel: 1.75 squares deep, as wide as the board
      near((g.panel.bottom - g.panel.top) / square, want.depth, px, "depth");
      assert.equal(g.panel.left, g.board.left);
      assert.equal(g.panel.right, g.board.right);
      // The gap, which is the letters' band
      near((g.panel.top - g.board.bottom) / square, want.gap, px, "gap");
      // The band beside the board, from the image's edge: the padding and
      // the numbers' 1.5 em column, as under Compact
      near(g.board.left / square, pad / square + want.column, px / 2, "band");
      // The rest of the image keeps its padding
      assert.equal(g.board.top, pad);
      assert.equal(g.width, g.board.right + pad);
      assert.equal(g.height, g.panel.bottom + pad);
      // The numbers where Compact has them: centred in the band with the
      // padding, at the image's edge without it
      assert.equal(g.digits.length, size);
      for (const digit of g.digits) {
        assert.equal(digit["text-anchor"], padding ? "middle" : "start");
        assert.equal(+digit.x, padding ? g.board.left / 2 : 0);
      }
      const compact = geometry(
        TPStoSVGString({ ...base, verticalLayoutStyle: "compact" }),
      );
      assert.deepEqual(g.digits, compact.digits);
      assert.equal(g.width, compact.width);
      assert.equal(g.board.left, compact.board.left);
    });

    test(`Full, ${key}: the letters' ink is in the middle of the gap`, () => {
      const canvas = TPStoCanvas({ ...base });
      const g = geometry(TPStoSVGString({ ...base }));
      const square = Math.round((g.board.right - g.board.left) / size);
      const gap = g.panel.top - g.board.bottom;
      // In SVG, on the baseline half a "b"'s ink below the middle
      const ink = measure(`${g.fontSize}px sans`, "b").actualBoundingBoxAscent;
      for (const letter of g.letters) {
        assert.equal(letter.dy, undefined);
        near(+letter.y, g.board.bottom + gap / 2 + ink / 2, 0.01, "baseline");
      }
      // In PNG, as much space above column b's letter as below it
      const ctx = canvas.getContext("2d");
      const { data } = ctx.getImageData(
        g.board.left + square,
        g.board.bottom,
        square,
        gap,
      );
      const bg = [1, 3, 5].map((k) =>
        parseInt(classic.colors.secondary.substr(k, 2), 16),
      );
      const rows = [];
      for (let row = 0; row < gap; row++) {
        for (let col = 0; col < square; col++) {
          const i = (row * square + col) * 4;
          if ([0, 1, 2].some((c) => Math.abs(data[i + c] - bg[c]) > 100)) {
            rows.push(row);
          }
        }
      }
      assert.ok(rows.length > 0, "no ink");
      const above = Math.min(...rows);
      const below = gap - 1 - Math.max(...rows);
      assert.ok(Math.abs(above - below) <= 1, `above ${above}, below ${below}`);
    });

    test(`Full, ${key}: each player's reserve in a line of its own`, () => {
      const g = geometry(TPStoSVGString({ ...base }));
      const square = (g.board.right - g.board.left) / size;
      assert.ok(g.reserve.length > 0);
      // Player 1's line half a square under the panel's top, player 2's
      // three quarters of a square lower; in each, its own pieces (and the
      // other player's first stone, swapped)
      const { colors } = classic;
      const player = (fill) =>
        [colors.player1flat, colors.player1special].includes(fill)
          ? 1
          : [colors.player2flat, colors.player2special].includes(fill)
            ? 2
            : null;
      const lines = { 0.5: [0, 0, 0], 1.25: [0, 0, 0] };
      for (const { box, fill } of g.reserve) {
        assert.ok(box.left >= g.panel.left && box.right <= g.panel.right);
        assert.ok(box.top >= g.panel.top && box.bottom <= g.panel.bottom);
        const y = (box.top + box.bottom) / 2;
        const row = Math.round(((y - g.panel.top) / square) * 4) / 4;
        assert.ok(row in lines, `row ${row}`);
        lines[row][player(fill) || 0]++;
      }
      assert.ok(lines[0.5][1] > lines[0.5][2] + 1, JSON.stringify(lines));
      assert.ok(lines[1.25][2] > lines[1.25][1] + 1, JSON.stringify(lines));
    });

    test(`Full, ${key}: each line runs to its capstones at the right end`, () => {
      // Craig, 2026-12-10: "They should be on the right side"
      const g = geometry(TPStoSVGString({ ...base }));
      const square = (g.board.right - g.board.left) / size;
      const { colors } = classic;
      for (const player of [1, 2]) {
        const row = player === 1 ? 0.5 : 1.25;
        const inLine = g.reserve.filter(({ box }) => {
          const y = (box.top + box.bottom) / 2;
          return Math.round(((y - g.panel.top) / square) * 4) / 4 === row;
        });
        const centre = ({ box }) => (box.left + box.right) / 2;
        const caps = inLine
          .filter(({ fill }) => fill === colors[`player${player}special`])
          .map(centre);
        const flats = inLine
          .filter(({ fill }) =>
            [colors.player1flat, colors.player2flat].includes(fill),
          )
          .map(centre);
        assert.ok(caps.length > 0 && flats.length > 0, `player ${player}`);
        assert.ok(
          Math.min(...caps) > Math.max(...flats),
          `player ${player}: caps ${caps}, flats ${flats}`,
        );
        // The capstones end the line half a square from the board's right
        // edge, and the line starts half a square from its left
        near(Math.max(...caps), g.board.right - square / 2, 1, "right end");
        near(Math.min(...flats), g.board.left + square / 2, 1, "left end");
      }
    });
  }

  test(`Full, ${position}: the header and the move number follow the board`, () => {
    const g = geometry(TPStoSVGString({ ...options, ...FULL }));
    const compact = geometry(
      TPStoSVGString({ ...options, verticalLayout: true }),
    );
    // The move number's row is where it was, centred over the board
    const number = (geom) =>
      geom.texts.find(({ text }) => /^\d+\.$/.test(text));
    assert.equal(+number(g).y, +number(compact).y);
    assert.equal(+number(g).x, (g.board.left + g.board.right) / 2);
    // The board lies where it does under Compact
    assert.equal(g.board.top, compact.board.top);
    assert.equal(g.board.left, compact.board.left);
    assert.equal(+number(g).x, +number(compact).x);
  });

  test(`Full, ${position}: the analysis follows the board`, () => {
    // What the suggestions draw, in PNG: the same pixels as under Compact,
    // as far to the right as the board lies (which is not at all)
    const box = (style) => {
      const opts = { ...options, ...style, ...BARE, boardEvalBar: false };
      const a = TPStoCanvas({ ...opts, suggestions: ["Cd2", "b3>"] });
      const b = TPStoCanvas({ ...opts });
      const da = a.getContext("2d").getImageData(0, 0, a.width, a.height).data;
      const db = b.getContext("2d").getImageData(0, 0, b.width, b.height).data;
      const result = { left: Infinity, top: Infinity, right: -1, bottom: -1 };
      for (let i = 0; i < da.length; i += 4) {
        if (
          da[i] !== db[i] ||
          da[i + 1] !== db[i + 1] ||
          da[i + 2] !== db[i + 2]
        ) {
          const x = (i / 4) % a.width;
          const y = Math.floor(i / 4 / a.width);
          result.left = Math.min(result.left, x);
          result.right = Math.max(result.right, x);
          result.top = Math.min(result.top, y);
          result.bottom = Math.max(result.bottom, y);
        }
      }
      return result;
    };
    const left = (style) =>
      geometry(TPStoSVGString({ ...options, ...style, ...BARE })).board.left;
    const compact = { verticalLayout: true };
    const shift = left(FULL) - left(compact);
    assert.equal(shift, 0);
    const full = box(FULL);
    const was = box(compact);
    assert.ok(was.right > was.left);
    assert.deepEqual(full, {
      left: was.left + shift,
      right: was.right + shift,
      top: was.top,
      bottom: was.bottom,
    });
  });

  if (options.boardEvalBar) {
    test(`Full, ${position}: the evaluation tint is the deeper panel's`, () => {
      const svg = TPStoSVGString({ ...options, ...FULL, ...BARE });
      const g = geometry(svg);
      const clip = svg.match(/<clipPath id="evalBarClip"><path d="([^"]*)"/)[1];
      assert.equal(clip, g.panelD);
      const square = (g.board.right - g.board.left) / size;
      near(
        (g.panel.bottom - g.panel.top) / square,
        PTN.UNPLAYED,
        1 / square,
        "depth",
      );
    });
  }

  for (const [layout, extra] of [
    ["small labels", { axisLabelsSmall: true }],
    ["no labels", { axisLabels: false }],
  ]) {
    test(`Full, ${position}, ${layout}: the deeper panel joins the board`, () => {
      const g = geometry(
        TPStoSVGString({ ...options, ...FULL, ...BARE, ...extra }),
      );
      const square = (g.board.right - g.board.left) / size;
      // The SVG draws a joined panel from under the board's top
      const depth = g.panel.bottom - g.board.bottom;
      near(depth / square, PTN.UNPLAYED, 1 / square, "depth");
      assert.equal(g.panel.top, g.board.top);
    });
  }

  test(`Full, ${position}, no reserves: draws as Compact`, () => {
    for (const extra of [{ ...BARE }, {}]) {
      const opts = { ...options, ...extra, unplayedPieces: false };
      const compact = { ...opts, verticalLayout: true };
      assert.equal(
        TPStoSVGString({ ...opts, ...FULL }),
        TPStoSVGString({ ...compact }),
      );
      assert.ok(
        TPStoCanvas({ ...opts, ...FULL })
          .toBuffer()
          .equals(TPStoCanvas({ ...compact }).toBuffer()),
      );
    }
  });

  test(`${position}: verticalLayoutStyle does nothing without verticalLayout`, () => {
    for (const style of ["full", "compact"]) {
      const opts = { ...options, verticalLayout: false };
      assert.equal(
        TPStoSVGString({ ...opts, verticalLayoutStyle: style }),
        TPStoSVGString({ ...opts }),
      );
      assert.ok(
        TPStoCanvas({ ...opts, verticalLayoutStyle: style })
          .toBuffer()
          .equals(TPStoCanvas({ ...opts }).toBuffer()),
      );
    }
  });

  test(`Full, ${position}: a size limit fits the deeper panel`, () => {
    for (const limit of [{ imageHeight: 500 }, { imageWidth: 300 }]) {
      const opts = { ...options, ...FULL, ...limit };
      const canvas = TPStoCanvas({ ...opts });
      const sanitized = sanitizeOptions({ ...opts });
      const board = new Board(sanitized);
      const theme = parseTheme(sanitized.theme);
      const dims = (pieceSize) =>
        computeCanvasDimensions(pieceSize, board, sanitized, theme);
      // The largest piece size that fits is the one drawn: its size is the
      // canvas's, and the next one's is past the limit
      const fits = (d) =>
        limit.imageHeight
          ? d.height <= limit.imageHeight
          : d.width <= limit.imageWidth;
      let pieceSize = 10;
      while (fits(dims(pieceSize + 1))) pieceSize++;
      assert.deepEqual(dims(pieceSize), {
        width: canvas.width,
        height: canvas.height,
      });
      assert.ok(fits(canvas));
    }
  });
}

test("Full draws as it did when the style was added", (t) => {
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
  assert.equal(Object.keys(actual).length, cases().length * 2);
  assert.equal(cases().length, POSITIONS.length * LAYOUTS.length);
  const changed = Object.keys(fixture.hashes).filter(
    (key) => actual[key] !== fixture.hashes[key],
  );
  assert.deepEqual(changed, [], `Changed: ${changed.join(", ")}`);
});
