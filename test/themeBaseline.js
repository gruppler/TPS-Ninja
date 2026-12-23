// Hashed renders of positions with flats, walls, capstones, stacks topped by
// each (with centred stack counts), the last ply's rings on a wall and on a
// capstone, analysis suggestions of each piece type and the unplayed pieces in
// both layouts, in every built-in theme and two custom ones (one with
// see-through capstone and border colours), in PNG and SVG.
//
// themeBaseline.json is an "as before this change" reference: its hashes were
// made from the source at the commit it names, before themes had wall and
// capstone border colours, so that a theme without them can be shown to draw
// exactly as it did. Regenerating it (node test/themeBaseline.js) replaces that
// reference with the output of the source it is run from; do it only from a
// checkout of that commit (with this file copied in), or knowingly.
//
// The walls and capstones cases ring the last ply's pieces (hlPieces). Their
// hashes alone were made again, from the source of the commit that made the
// ring the piece's border in the primary colour, after showing that with
// hlPieces off all of them still draw exactly as at the reference commit. The
// suggestions cases are still the reference commit's.
//
// The vertical layout's hashes (every key with "vertical") alone were made
// again, from the source of commit 18ff320, which moved the large x-axis
// letters to between the board and the reserves in vertical layout, after
// showing that every horizontal hash still matched and that exactly the 120
// vertical ones changed.
//
// They were made again, from the source of commit 7d27546, which makes the gap
// between the board and the reserves the letters' height plus the padding,
// with the letters centred in it, after showing that every horizontal hash
// still matched and that the same 120 vertical ones changed.
//
// And again, from the source of the commit after it (Craig, 2026-12-06: "I
// think C"), which centres the letters in that gap by their line box, with no
// raise for their x-height, after showing that every horizontal hash still
// matched and that the same 120 vertical ones changed.
//
// All of them were made again, from the source of the commit that outlines
// suggested placements in the primary colour (every case has some), after
// showing that without the outline every hash still matched.
//
// The hashes hold only where they were made: PNG bytes depend on the canvas
// and cairo build and on the font "sans" resolves to, and SVG text is measured
// through canvas. The fixture records a canary, the hashes of one simple
// render, and what it was made with; where the canary differs, the comparison
// is skipped, not failed. themeFallback.test.js proves the fallbacks anywhere.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TPStoCanvas, TPStoSVGString } from "../src/index.js";
import themes from "../src/themes.js";

// The commit whose source made themeBaseline.json's hashes
export const REFERENCE_COMMIT = "3cd6a36";

export const POSITIONS = [
  [
    "walls",
    {
      tps: "x6/x2,2,x,1S,x/x2,12,x3/x2,2121S,x2,1C/x,1,x,2C,x2/2S,x5 1 10",
      ply: "3c3+12",
      hlPieces: true,
      centerStackCounts: true,
      suggestions: ["Cb1", "Sc1", "d1", "Se2"],
    },
  ],
  [
    "capstones",
    {
      // A capstone moving on top of three pieces, ringed, over a count
      tps: "x6/x2,2S,x3/x6/x2,1121C,x3/x,2,x,2C,x2/1,x5 1 10",
      ply: "3c3>",
      hlPieces: true,
      centerStackCounts: true,
      suggestions: ["Cf6", "Sa6", "b6"],
    },
  ],
  [
    "suggestions",
    {
      // Player 1's suggestions, the others being player 2's
      tps: "x6/x6/x6/x6/x6/1,2,x4 1 2",
      suggestions: ["Cc3", "Sd3", "e3"],
    },
  ],
];

// A custom theme, with colours of its own for every piece
export const CUSTOM = {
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

// The custom theme with see-through capstone and border colours
export const TRANSLUCENT = {
  ...CUSTOM,
  id: "translucent",
  colors: {
    ...CUSTOM.colors,
    player1special: "#fff8e199",
    player1border: "#e65100aa",
    player2special: "#0d47a1cc",
    player2border: "#00005180",
  },
};

export const THEMES = [
  ...themes.map((theme) => [theme.id, theme]),
  ["custom", CUSTOM],
  ["translucent", TRANSLUCENT],
];

export const LAYOUTS = [
  ["horizontal", {}],
  ["vertical", { verticalLayout: true }],
];

const hash = (data) => createHash("sha256").update(data).digest("hex");

// Each theme is passed as a JSON string, so that rendering doesn't mark the
// built-in theme objects themselves
export const renderSVG = (theme, options) =>
  TPStoSVGString({ ...options, theme: JSON.stringify(theme) });

export const renderPNG = (theme, options) =>
  TPStoCanvas({ ...options, theme: JSON.stringify(theme) }).toBuffer(
    "image/png",
  );

// Every case: [key, theme, options]
export function cases() {
  const result = [];
  for (const [id, theme] of THEMES) {
    for (const [name, position] of POSITIONS) {
      for (const [layout, extra] of LAYOUTS) {
        const options = { ...position, ...extra };
        result.push([`${id} ${name} ${layout}`, theme, options]);
      }
    }
  }
  return result;
}

export function hashes() {
  const result = {};
  for (const [key, theme, options] of cases()) {
    result[`${key} svg`] = hash(renderSVG(theme, options));
    result[`${key} png`] = hash(renderPNG(theme, options));
  }
  return result;
}

// One simple render with text, untouched by piece colours, whose hashes tell
// whether this machine draws as the one that made the fixture
export function canary() {
  const theme = themes.find((t) => t.id === "classic");
  const options = { tps: "x3/x3/x3 1 1" };
  return {
    svg: hash(renderSVG(theme, options)),
    png: hash(renderPNG(theme, options)),
  };
}

// What this machine renders with
export function environment() {
  let font = null;
  try {
    font = execFileSync("fc-match", ["sans"], { encoding: "utf8" }).trim();
  } catch (error) {
    // fontconfig's fc-match isn't everywhere
  }
  return {
    canvas: createRequire(import.meta.url)("canvas/package.json").version,
    node: process.version,
    font,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL("./themeBaseline.json", import.meta.url);
  const fixture = {
    reference: `As before this change: made from the source at commit ${REFERENCE_COMMIT}. Regenerating replaces this reference.`,
    commit: REFERENCE_COMMIT,
    madeWith: environment(),
    canary: canary(),
    hashes: hashes(),
  };
  writeFileSync(file, JSON.stringify(fixture, null, 2) + "\n");
  console.log(`Wrote ${fileURLToPath(file)}`);
}
