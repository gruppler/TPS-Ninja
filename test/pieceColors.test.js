// A theme's wall colour (player{n}wall) and capstone border colour
// (player{n}capborder): a standing stone is filled with the wall colour and a
// capstone with the special colour; a capstone is stroked with the capstone
// border colour, flats and walls with the border colour. Absent, they fall
// back to the special and border colours when the theme is read.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString, parseTheme } = require("../src");
const {
  themes,
  getPieceBorderColor,
  getPieceColor,
  isPieceDark,
} = require("../src/themes");

// Given a theme object, parseTheme works out its flags in place
const computeThemeBooleans = parseTheme;

const copy = (theme) => JSON.parse(JSON.stringify(theme));
const classic = () => copy(themes.find((t) => t.id === "classic"));

// Classic, with a colour of its own for each part of each player's pieces
const COLORS = {
  player1flat: "#a00001",
  player1wall: "#a00002",
  player1special: "#a00003",
  player1border: "#a00004",
  player1capborder: "#a00005",
  player2flat: "#b00001",
  player2wall: "#b00002",
  player2special: "#b00003",
  player2border: "#b00004",
  player2capborder: "#b00005",
};
const distinct = (extra = {}) => {
  const theme = classic();
  theme.id = "distinct";
  Object.assign(theme.colors, COLORS, extra);
  return theme;
};
const c = (player, key) => COLORS[`player${player}${key}`];

const attrs = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );

// The filled shapes of an SVG in drawing order
const shapes = (svg) =>
  [...svg.matchAll(/<(path|circle)\b[^>]*>/g)].map(([tag]) => attrs(tag));
const filled = (svg, fill) => shapes(svg).filter((s) => s.fill === fill);

const svg = (theme, options) =>
  TPStoSVGString({ theme: JSON.stringify(theme), ...options });

// A flat, a wall and a capstone of each player
const PIECES = "1,1S,1C,x3/x6/x6/x6/x6/2,2S,2C,x3 1 3";

test("a theme without wall and capstone border colours falls back to special and border", () => {
  const theme = classic();
  for (const player of [1, 2]) {
    const color = (key) => theme.colors[`player${player}${key}`];
    assert.equal(getPieceColor(theme, player, "flat"), color("flat"));
    assert.equal(getPieceColor(theme, player, "wall"), color("special"));
    assert.equal(getPieceColor(theme, player, "cap"), color("special"));
    for (const type of ["flat", "wall", "cap"]) {
      assert.equal(getPieceBorderColor(theme, player, type), color("border"));
    }
  }
  assert.equal(theme.colors.player1wall, undefined, "nothing is stored");
  assert.equal(theme.colors.player1capborder, undefined, "nothing is stored");
});

test("a theme's wall and capstone border colours are the ones read", () => {
  const theme = distinct();
  for (const player of [1, 2]) {
    assert.equal(getPieceColor(theme, player, "flat"), c(player, "flat"));
    assert.equal(getPieceColor(theme, player, "wall"), c(player, "wall"));
    assert.equal(getPieceColor(theme, player, "cap"), c(player, "special"));
    assert.equal(
      getPieceBorderColor(theme, player, "flat"),
      c(player, "border"),
    );
    assert.equal(
      getPieceBorderColor(theme, player, "wall"),
      c(player, "border"),
    );
    assert.equal(
      getPieceBorderColor(theme, player, "cap"),
      c(player, "capborder"),
    );
  }
});

test("a wall colour alone, or a capstone border colour alone, leaves the other to its fallback", () => {
  const wallOnly = classic();
  const capBorderOnly = classic();
  for (const player of [1, 2]) {
    wallOnly.colors[`player${player}wall`] = c(player, "wall");
    capBorderOnly.colors[`player${player}capborder`] = c(player, "capborder");
  }
  for (const player of [1, 2]) {
    const color = (key) => wallOnly.colors[`player${player}${key}`];
    assert.equal(getPieceColor(wallOnly, player, "wall"), c(player, "wall"));
    assert.equal(getPieceColor(wallOnly, player, "cap"), color("special"));
    assert.equal(getPieceBorderColor(wallOnly, player, "cap"), color("border"));
    assert.equal(
      getPieceColor(capBorderOnly, player, "wall"),
      color("special"),
    );
    assert.equal(
      getPieceBorderColor(capBorderOnly, player, "cap"),
      c(player, "capborder"),
    );
    assert.equal(
      getPieceBorderColor(capBorderOnly, player, "wall"),
      color("border"),
    );
  }

  // Drawn: walls in their colour, capstones bordered as the flats
  const options = { tps: PIECES, unplayedPieces: false };
  let out = svg(wallOnly, options);
  for (const player of [1, 2]) {
    const color = (key) => wallOnly.colors[`player${player}${key}`];
    assert.equal(filled(out, c(player, "wall")).length, 1);
    const caps = filled(out, color("special"));
    assert.equal(caps.length, 1, `player ${player}'s capstone`);
    assert.equal(caps[0].stroke, color("border"));
  }
  // Drawn: walls in the capstone colour, capstones in their own border
  out = svg(capBorderOnly, options);
  for (const player of [1, 2]) {
    const color = (key) => capBorderOnly.colors[`player${player}${key}`];
    const strokes = filled(out, color("special")).map((s) => s.stroke);
    assert.deepEqual(
      strokes.sort(),
      [c(player, "capborder"), color("border")].sort(),
      `player ${player}'s wall and capstone`,
    );
  }
});

test("reading and drawing a theme writes no wall or capstone border colour into it", () => {
  const keys = (theme) => Object.keys(theme.colors).sort();
  const options = { tps: PIECES, ply: "c6>", hlPieces: true };

  // A theme object, read and drawn as it is
  const theme = classic();
  const before = keys(theme);
  computeThemeBooleans(theme);
  TPStoSVGString({ ...options, theme });
  TPStoCanvas({ ...options, theme });
  assert.deepEqual(keys(theme), before);

  // The built-in themes, drawn by name
  const builtIn = themes.find((t) => t.id === "classic");
  const builtInBefore = keys(builtIn);
  TPStoSVGString({ ...options, theme: "classic" });
  TPStoCanvas({ ...options, theme: "classic" });
  assert.deepEqual(keys(builtIn), builtInBefore);
  for (const t of themes) {
    for (const player of [1, 2]) {
      assert.equal(t.colors[`player${player}wall`], undefined, t.id);
      assert.equal(t.colors[`player${player}capborder`], undefined, t.id);
    }
  }
});

test("WallDark follows the wall colour, or the special colour without one", () => {
  const dark = "#101010";
  const light = "#f0f0f0";
  const theme = classic();
  theme.colors.player1special = dark;
  theme.colors.player2special = light;
  computeThemeBooleans(theme);
  assert.equal(theme.player1WallDark, true);
  assert.equal(theme.player2WallDark, false);
  assert.equal(theme.player1WallDark, theme.player1SpecialDark);
  assert.equal(theme.player2WallDark, theme.player2SpecialDark);

  theme.colors.player1wall = light;
  theme.colors.player2wall = dark;
  computeThemeBooleans(theme);
  assert.equal(theme.player1WallDark, false);
  assert.equal(theme.player1SpecialDark, true);
  assert.equal(theme.player2WallDark, true);
  assert.equal(theme.player2SpecialDark, false);
  assert.equal(isPieceDark(theme, 1, "wall"), false);
  assert.equal(isPieceDark(theme, 1, "cap"), true);
  assert.equal(isPieceDark(theme, 1, "flat"), theme.player1FlatDark);
});

test("SVG: a wall takes the wall colour and border, a capstone the special colour and capstone border", () => {
  const out = svg(distinct(), { tps: PIECES, unplayedPieces: false });
  for (const player of [1, 2]) {
    const walls = filled(out, c(player, "wall"));
    const caps = filled(out, c(player, "special"));
    const flats = filled(out, c(player, "flat"));
    assert.equal(walls.length, 1, `player ${player}'s wall`);
    assert.equal(walls[0].stroke, c(player, "border"));
    assert.equal(caps.length, 1, `player ${player}'s capstone`);
    assert.equal(caps[0].stroke, c(player, "capborder"));
    assert.ok(flats.length >= 1, `player ${player}'s flat`);
    flats.forEach((flat) => assert.equal(flat.stroke, c(player, "border")));
  }
});

for (const verticalLayout of [false, true]) {
  test(`SVG: the unplayed capstones take the capstone border (${
    verticalLayout ? "vertical" : "horizontal"
  } layout)`, () => {
    const out = svg(distinct(), {
      tps: "x6/x6/x6/x6/x6/1,2,x4 1 2",
      verticalLayout,
    });
    for (const player of [1, 2]) {
      const caps = filled(out, c(player, "special"));
      assert.ok(caps.length >= 1, `player ${player}'s unplayed capstone`);
      caps.forEach((cap) => assert.equal(cap.stroke, c(player, "capborder")));
      filled(out, c(player, "flat")).forEach((flat) =>
        assert.equal(flat.stroke, c(player, "border")),
      );
    }
  });
}

// The ring on the last ply's piece: its border, stroked in the primary
// colour instead of its own, the ring over it and the fill inside the ring
const ringLayers = (out, theme) => {
  const all = shapes(out);
  const i = all.findIndex((s) => s.fill === theme.colors.primary && !s.stroke);
  return [all[i - 1].stroke, ...all.slice(i, i + 2).map((s) => s.fill)];
};

test("SVG: the ring on a capstone replaces its border, inside it the capstone colour", () => {
  const theme = distinct();
  const out = svg(theme, {
    tps: "x6/x6/x6/x6/x6/1,2,x4 1 2",
    ply: "Cc3",
    hlPieces: true,
    unplayedPieces: false,
  });
  assert.deepEqual(ringLayers(out, theme), [
    theme.colors.primary,
    theme.colors.primary,
    c(1, "special"),
  ]);
});

test("SVG: the ring on a wall replaces its border, inside it the wall colour", () => {
  const theme = distinct();
  const out = svg(theme, {
    tps: "x6/x6/x6/x6/x6/1,2,x4 1 2",
    ply: "Sc3",
    hlPieces: true,
    unplayedPieces: false,
  });
  assert.deepEqual(ringLayers(out, theme), [
    theme.colors.primary,
    theme.colors.primary,
    c(1, "wall"),
  ]);
});

test("SVG: suggested walls and capstones take their own colours", () => {
  // Player 1 to move, with no walls or capstones on the board
  const out = svg(distinct(), {
    tps: "x6/x6/x6/x6/x6/1,2,x4 1 2",
    unplayedPieces: false,
    suggestions: ["Cc3", "Sd3", "e3"],
  });
  const walls = filled(out, c(1, "wall"));
  const caps = filled(out, c(1, "special"));
  assert.equal(walls.length, 1, "the suggested wall");
  assert.equal(walls[0].stroke, c(1, "border"));
  assert.equal(caps.length, 1, "the suggested capstone");
  assert.equal(caps[0].stroke, c(1, "capborder"));
});

test("SVG: a centred stack count on a wall follows the wall colour", () => {
  const dark = "#101010";
  const light = "#f0f0f0";
  const theme = distinct({
    player1wall: light,
    player1special: dark,
    player2wall: dark,
    player2special: light,
  });
  const out = svg(theme, {
    // Stacks of 3 under player 1's wall and 4 under player 2's, 5 under
    // player 1's capstone and 6 under player 2's
    tps: "x6/x6/x6/x6/x6/221S,2212S,22221C,121212C,x2 1 10",
    axisLabels: false,
    centerStackCounts: true,
    unplayedPieces: false,
  });
  const count = (n) => {
    const tag = out.match(new RegExp(`<text\\b[^>]*>${n}</text>`));
    assert.ok(tag, `the count ${n}`);
    return attrs(tag[0]).fill;
  };
  const { textLight, textDark } = theme.colors;
  assert.equal(count(3), textDark, "player 1's light wall");
  assert.equal(count(4), textLight, "player 2's dark wall");
  assert.equal(count(5), textLight, "player 1's dark capstone");
  assert.equal(count(6), textDark, "player 2's light capstone");
});

// A theme with distinct colours and a border wide enough to sample its
// middle, the SVG of a position in it and a reader of the PNG's pixels
const png = (options) => {
  const theme = distinct();
  theme.vars["piece-border-width"] = 6;
  const out = svg(theme, options);
  const ctx = TPStoCanvas({
    ...options,
    theme: JSON.stringify(theme),
  }).getContext("2d");
  const pixel = (x, y) =>
    "#" +
    [...ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data.slice(0, 3)]
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
  return { out, pixel };
};

test("PNG: a wall takes the wall colour and border, a capstone the special colour and capstone border", () => {
  const { out, pixel } = png({ tps: PIECES, unplayedPieces: false });
  for (const player of [1, 2]) {
    // The capstone: a circle, its border centred on its edge
    const cap = filled(out, c(player, "special"))[0];
    const [cx, cy, r] = [cap.cx, cap.cy, cap.r].map(Number);
    assert.equal(pixel(cx, cy), c(player, "special"));
    assert.equal(pixel(cx, cy - r), c(player, "capborder"));
    // The wall: rotated about the middle of its square, its border centred
    // on the middle of its end
    const [, wx, wy, angle] = out
      .match(
        new RegExp(
          `translate\\(([\\d.]+),([\\d.]+)\\) rotate\\((-?\\d+)\\)[^>]*>\\s*<path[^>]*fill="${c(player, "wall")}"`,
        ),
      )
      .map(Number);
    const wall = filled(out, c(player, "wall"))[0];
    const ys = [...wall.d.matchAll(/-?[\d.]+/g)]
      .map(Number)
      .filter((n, i) => i % 2 === 1);
    const top = Math.min(...ys);
    const a = (angle * Math.PI) / 180;
    assert.equal(pixel(wx, wy), c(player, "wall"));
    assert.equal(
      pixel(wx - top * Math.sin(a), wy + top * Math.cos(a)),
      c(player, "border"),
    );
  }
});

test("PNG: suggested walls and capstones take their own colours", () => {
  const { out, pixel } = png({
    tps: "x6/x6/x6/x6/x6/1,2,x4 1 2",
    unplayedPieces: false,
    suggestions: ["Cc3", "Sd3"],
  });
  const cap = filled(out, c(1, "special"))[0];
  const [cx, cy, r] = [cap.cx, cap.cy, cap.r].map(Number);
  assert.equal(pixel(cx, cy), c(1, "special"));
  assert.equal(pixel(cx, cy - r), c(1, "capborder"));
  const [, wx, wy] = out
    .match(/translate\(([\d.]+),([\d.]+)\) rotate\(-?\d+\)">/)
    .map(Number);
  assert.equal(pixel(wx, wy), c(1, "wall"));
});
