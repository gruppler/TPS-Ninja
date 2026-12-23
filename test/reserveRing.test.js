// With hlPieces, a placement not yet done rings the piece it will place where
// it waits in the reserve: the piece that leaves the reserve when the ply is
// done, of the colour the ply takes (the opponent's in a swap opening's first
// turns), a flat for a flat or a wall and a capstone for a capstone
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString } = require("../src");
const { Board } = require("../src/Board");
const { Ply } = require("../src/Ply");
const { themes } = require("../src/themes");

const MID1 = "x6/x2,2,x3/x2,12,x3/x2,2121S,x3/x,1,x,2C,x2/x6 1 10";
const MID2 = "x6/x2,2,x3/x2,12,x3/x2,2121S,x3/x,1,x,2,x2/x6 2 10";
const EMPTY = "x6/x6/x6/x6/x6/x6 1 1";
const PLACEMENTS = {
  flat: { tps: MID1, hl: "a1", color: 1, type: "flat", count: 1 },
  wall: { tps: MID1, hl: "Sa1", color: 1, type: "flat", count: 1 },
  "player 1's capstone": {
    tps: MID1,
    hl: "Ca1",
    color: 1,
    type: "cap",
    count: 1,
  },
  "player 2's capstone": {
    tps: MID2,
    hl: "Ca1",
    color: 2,
    type: "cap",
    count: 1,
  },
  "player 2's flat": { tps: MID2, hl: "f6", color: 2, type: "flat", count: 1 },
  "the first ply": { tps: EMPTY, hl: "a1", color: 2, type: "flat", count: 1 },
  "the second ply": {
    tps: "x6/x6/x6/x6/x6/2,x5 2 1",
    hl: "f6",
    color: 1,
    type: "flat",
    count: 1,
  },
  "a double black stack's first ply": {
    tps: EMPTY,
    hl: "a1",
    opening: "double black stack",
    color: 2,
    type: "flat",
    count: 2,
  },
};

const id = (piece) => `${piece.color}${piece.type}${piece.index}`;

for (const [name, p] of Object.entries(PLACEMENTS)) {
  test(`${name}: the ply's pieces before it's done are the ones it places`, () => {
    const options = { tps: p.tps, opening: p.opening || "swap" };
    const before = new Board(options);
    const waiting = before.getPlyPieces(new Ply(p.hl), false);
    const after = new Board(options);
    const ply = after.doPly(p.hl);
    const placed = after.getPlyPieces(ply, true);
    assert.equal(waiting.length, p.count);
    assert.deepEqual(waiting.map(id), placed.map(id));
    for (const piece of waiting) {
      assert.equal(piece.square, null);
      assert.equal(piece.color, p.color);
      assert.equal(piece.type, p.type);
    }
  });
}

test("a ply not done that can't be placed has no pieces", () => {
  // Player 2's capstone is on the board already
  const board = new Board({ tps: MID1.replace(/ 1 10$/, " 2 10") });
  assert.deepEqual(board.getPlyPieces(new Ply("Ca1"), false), []);
});

const copy = (theme) => JSON.parse(JSON.stringify(theme));
const classic = copy(themes.find((t) => t.id === "classic"));
const noBorder = copy(classic);
noBorder.id = "no-border";
noBorder.vars["piece-border-width"] = 0;
const THEMES = { classic, "no border": noBorder };

// The board's corner at the origin, so that the reserve is what lies past its
// edge: to the right, or below it in a vertical layout
const BARE = { padding: false, axisLabels: false, turnIndicator: false };
const BOARD = 6 * 2 * Math.round((48 * 5) / 6);
const inReserve = (x, y, vertical) => (vertical ? y >= BOARD : x >= BOARD);

const pixels = (canvas) =>
  canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;

// The pixels that differ between two images of the same size
function diff(a, b, width) {
  const da = pixels(a);
  const db = pixels(b);
  const result = [];
  for (let i = 0; i < da.length; i += 4) {
    if (
      da[i] !== db[i] ||
      da[i + 1] !== db[i + 1] ||
      da[i + 2] !== db[i + 2] ||
      da[i + 3] !== db[i + 3]
    ) {
      result.push({ x: (i / 4) % width, y: Math.floor(i / 4 / width), i });
    }
  }
  return result;
}

const hex = (color) => [1, 3, 5].map((k) => parseInt(color.substr(k, 2), 16));

for (const [name, p] of Object.entries(PLACEMENTS)) {
  for (const vertical of [false, true]) {
    for (const [themeName, theme] of Object.entries(THEMES)) {
      const what = `${name}, ${themeName}${vertical ? ", vertical" : ""}`;
      const base = {
        tps: p.tps,
        opening: p.opening || "swap",
        theme: JSON.stringify(theme),
        verticalLayout: vertical,
        hlSquares: false,
        ...BARE,
      };

      test(`PNG, ${what}: the ring is on the piece that leaves the reserve`, () => {
        const plain = TPStoCanvas({ ...base, hl: p.hl, plyIsDone: false });
        const ringed = TPStoCanvas({
          ...base,
          hl: p.hl,
          plyIsDone: false,
          hlPieces: true,
        });
        const done = TPStoCanvas({ ...base, ply: p.hl });
        const { width } = plain;

        // Where the reserve changes once the ply is done: the piece it took
        const left = diff(plain, done, width).filter(({ x, y }) =>
          inReserve(x, y, vertical),
        );
        assert.ok(left.length, "no piece left the reserve");
        const box = {
          left: Math.min(...left.map(({ x }) => x)) - 1,
          right: Math.max(...left.map(({ x }) => x)) + 1,
          top: Math.min(...left.map(({ y }) => y)) - 1,
          bottom: Math.max(...left.map(({ y }) => y)) + 1,
        };

        const ring = diff(plain, ringed, width);
        assert.ok(ring.length, "nothing was ringed");
        for (const { x, y } of ring) {
          assert.ok(
            x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
            `pixel ${x},${y} changed away from the piece leaving the reserve`,
          );
        }

        // In the ring's colour
        const primary = hex(theme.colors.primary);
        const data = pixels(ringed);
        const inPrimary = ring.filter(({ i }) =>
          [0, 1, 2].every((c) => Math.abs(data[i + c] - primary[c]) < 24),
        );
        assert.ok(inPrimary.length, "no pixel took the ring's colour");
      });

      test(`SVG, ${what}: a ring for each piece the ply places`, () => {
        const plain = TPStoSVGString({ ...base, hl: p.hl, plyIsDone: false });
        const ringed = TPStoSVGString({
          ...base,
          hl: p.hl,
          plyIsDone: false,
          hlPieces: true,
        });
        const count = (svg) =>
          svg.split(`fill="${theme.colors.primary}"`).length - 1;
        assert.equal(count(ringed) - count(plain), p.count);
      });
    }
  }
}

// What the ply leaves alone draws as without hlPieces
const UNCHANGED = {
  "hidden reserves": { hl: "a1", plyIsDone: false, unplayedPieces: false },
  "a move not done": { hl: "b2+", plyIsDone: false },
};
for (const [name, extra] of Object.entries(UNCHANGED)) {
  for (const vertical of [false, true]) {
    test(`${name}${vertical ? ", vertical" : ""}: no ring in the reserve`, () => {
      const base = { tps: MID1, verticalLayout: vertical, ...extra };
      const plain = { ...base, hlSquares: false };
      const ringed = { ...base, hlPieces: true };
      if (name === "hidden reserves") {
        assert.ok(
          TPStoCanvas({ ...plain })
            .toBuffer("image/png")
            .equals(TPStoCanvas({ ...ringed }).toBuffer("image/png")),
        );
        assert.equal(
          TPStoSVGString({ ...plain }),
          TPStoSVGString({ ...ringed }),
        );
      } else {
        // The pieces on the board are ringed; the reserve is untouched
        const a = TPStoCanvas({ ...plain, ...BARE });
        const b = TPStoCanvas({ ...ringed, ...BARE });
        const changed = diff(a, b, a.width);
        assert.ok(changed.length);
        assert.ok(!changed.some(({ x, y }) => inReserve(x, y, vertical)));
      }
    });
  }
}
