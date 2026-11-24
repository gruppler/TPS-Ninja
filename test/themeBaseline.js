// Renders of a position with flats, walls, capstones, stacks, the last ply's
// rings, centred stack counts, analysis suggestions of each piece type and the
// unplayed pieces in both layouts, in every built-in theme and a custom one,
// hashed. themeBaseline.json holds the hashes as they were before themes had
// wall and capstone border colours: a theme without them must still draw
// exactly as it did.
//
// Run this file (node test/themeBaseline.js) to write themeBaseline.json from
// the current source, only at a commit whose output is the reference.
const { createHash } = require("node:crypto");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { TPStoCanvas, TPStoSVGString } = require("../src");
const { themes } = require("../src/themes");

const POSITION = {
  tps: "x6/x2,2,x,1S,x/x2,12,x3/x2,2121S,x2,1C/x,1,x,2C,x2/2S,x5 1 10",
  ply: "3c3+12",
  hlPieces: true,
  centerStackCounts: true,
  suggestions: ["Cb1", "Sc1", "d1", "Se2"],
};

// A custom theme, with colours of its own for every piece
const CUSTOM = {
  id: "custom",
  boardStyle: "grid1",
  boardChecker: false,
  vars: { "piece-border-width": 2 },
  colors: {
    primary: "#ff9800",
    secondary: "#37474f",
    board1: "#a1887f",
    board2: "#8d6e63",
    board3: "#6d4c41",
    player1: "#fff3e0",
    player1road: "#ffe0b2",
    player1flat: "#ffcc80",
    player1special: "#fff8e1",
    player1border: "#e65100",
    player2: "#1a237e",
    player2road: "#283593",
    player2flat: "#3949ab",
    player2special: "#0d47a1",
    player2border: "#000051",
    textLight: "#fafafacd",
    textDark: "#212121cd",
    umbra: "#00000033",
  },
};

// Each theme as a JSON string, so that rendering doesn't mark the built-in
// theme objects themselves
const THEMES = [
  ...themes.map((theme) => [theme.id, theme]),
  ["custom", CUSTOM],
].map(([id, theme]) => [id, JSON.stringify(theme)]);

const LAYOUTS = [
  ["horizontal", {}],
  ["vertical", { verticalLayout: true }],
];

const hash = (data) => createHash("sha256").update(data).digest("hex");

const renderSVG = (theme, extra = {}) =>
  TPStoSVGString({ ...POSITION, theme, ...extra });

const renderPNG = (theme, extra = {}) =>
  TPStoCanvas({ ...POSITION, theme, ...extra }).toBuffer("image/png");

function hashes() {
  const result = {};
  for (const [id, theme] of THEMES) {
    for (const [layout, extra] of LAYOUTS) {
      result[`${id} ${layout} svg`] = hash(renderSVG(theme, extra));
      result[`${id} ${layout} png`] = hash(renderPNG(theme, extra));
    }
  }
  return result;
}

module.exports = {
  POSITION,
  CUSTOM,
  THEMES,
  LAYOUTS,
  renderSVG,
  renderPNG,
  hashes,
};

if (require.main === module) {
  const file = join(__dirname, "themeBaseline.json");
  writeFileSync(file, JSON.stringify(hashes(), null, 2) + "\n");
  console.log(`Wrote ${file}`);
}
