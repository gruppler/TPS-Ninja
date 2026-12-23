// Renders for axisBetweenReserves.test.js. In vertical layout with the
// unplayed pieces and the large axis labels, the x-axis letters sit between
// the board and the reserve panel; every other configuration draws as it did.
//
// Round 2, Craig, 2026-12-06: "The spacing above and below the column labels
// should be equal, which will make the canvas size a bit taller." The gap
// between the board and the panel is now the letters' height plus the padding,
// so the changed cases' images are the padding taller than the sizes recorded
// here, which were made before either round; the test adds the padding.
//
// Round 3, Craig, 2026-12-06, after seeing four variants: "I think C". The gap
// is as in round 2, but the letters are centred in it by their line box, as
// the row numbers are in their band, with no raise for their x-height.
//
// axisBetweenReserves.json was made (node test/axisBetweenReserves.js) from the
// source before that change: the hashes of the configurations it leaves alone,
// and the image sizes of the ones it changes, which it keeps. Like
// themeBaseline.json, the hashes hold only on a machine that renders as the
// one that made them did; the fixture's canary tells.
const { createHash } = require("node:crypto");
const { writeFileSync } = require("node:fs");
const path = require("node:path");
const { TPStoCanvas, TPStoSVGString } = require("../src/index");
const { canary } = require("./themeBaseline");

const POSITIONS = [
  [
    "5x5",
    {
      tps: "x5/x2,2,x2/x,1,12,x2/x5/x5 1 4",
      hl: "a1",
      plyIsDone: false,
      hlPieces: true,
    },
  ],
  [
    "8x8",
    {
      tps: "x8/x8/x3,2,x4/x2,1,21,x4/x8/x8/x8/x8 2 4",
      boardEvalBar: true,
      evaluation: 40,
    },
  ],
];

const PADDINGS = [
  ["padding", { padding: true }],
  ["no padding", { padding: false }],
];

// What the change leaves alone
const UNCHANGED = [
  ["horizontal", {}],
  ["vertical, small labels", { verticalLayout: true, axisLabelsSmall: true }],
  ["vertical, no labels", { verticalLayout: true, axisLabels: false }],
  ["vertical, no reserves", { verticalLayout: true, unplayedPieces: false }],
];

// What it changes
const CHANGED = { verticalLayout: true };

const hash = (data) => createHash("sha256").update(data).digest("hex");

// Every case: [key, options]
function cases(layouts) {
  const result = [];
  for (const [position, options] of POSITIONS) {
    for (const [padding, paddingOptions] of PADDINGS) {
      for (const [layout, extra] of layouts) {
        result.push([
          `${position} ${padding} ${layout}`,
          { ...options, ...paddingOptions, ...extra },
        ]);
      }
    }
  }
  return result;
}

function hashes() {
  const result = {};
  for (const [key, options] of cases(UNCHANGED)) {
    result[`${key} svg`] = hash(TPStoSVGString({ ...options }));
    result[`${key} png`] = hash(TPStoCanvas({ ...options }).toBuffer());
  }
  return result;
}

function sizes() {
  const result = {};
  for (const [key, options] of cases([["changed", CHANGED]])) {
    const { width, height } = TPStoCanvas({ ...options });
    result[key] = [width, height];
  }
  return result;
}

exports.POSITIONS = POSITIONS;
exports.PADDINGS = PADDINGS;
exports.UNCHANGED = UNCHANGED;
exports.CHANGED = CHANGED;
exports.cases = cases;
exports.hashes = hashes;
exports.sizes = sizes;

if (require.main === module) {
  const file = path.join(__dirname, "axisBetweenReserves.json");
  const fixture = { canary: canary(), hashes: hashes(), sizes: sizes() };
  writeFileSync(file, JSON.stringify(fixture, null, 2) + "\n");
  console.log(`Wrote ${file}`);
}
