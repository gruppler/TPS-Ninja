// Renders for verticalLayoutStyle.test.js: the vertical layout under its Full
// style (verticalLayoutStyle: "full"), as PTN Ninja's 2D board draws it under
// Full. Compact, the default, is themeBaseline's and axisBetweenReserves's.
//
// verticalLayoutStyle.json was made (node test/verticalLayoutStyle.js) from
// the source of the commit that added the style, and made again from the
// commit after it, which keeps Compact's band beside the board and the
// numbers in it, as PTN Ninja's 2D board does, the 3D frame's numbers' band
// setting only the gap's height; and again from the commit that runs each
// player's line to its capstones at the right end; and
// again from the commit that outlines suggested placements, which only the
// cases with suggestions show, with the shorter arrows merged just before it. Like themeBaseline.json,
// its hashes hold only on a machine that renders as the one that made them did;
// the fixture's canary tells.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TPStoCanvas, TPStoSVGString } from "../src/index.js";
import { canary } from "./themeBaseline.js";
import { POSITIONS } from "./axisBetweenReserves.js";

export const FULL = { verticalLayout: true, verticalLayoutStyle: "full" };

// No header, so that the board's top is the padding
export const BARE = { turnIndicator: false, moveNumber: false };

export const LAYOUTS = [
  ["reserves", { ...BARE }],
  ["reserves, no padding", { ...BARE, padding: false }],
  ["reserves, move number", {}],
  ["reserves, move number, suggestions", { suggestions: ["Cd2", "b3>"] }],
  ["reserves, small labels", { ...BARE, axisLabelsSmall: true }],
  ["reserves, no labels", { ...BARE, axisLabels: false }],
  ["no reserves", { ...BARE, unplayedPieces: false }],
  ["no reserves, move number", { unplayedPieces: false }],
  ["reserves, turned", { ...BARE, transform: [1, 0] }],
];

const hash = (data) => createHash("sha256").update(data).digest("hex");

// Every case: [key, options], at 5x5 and 8x8
export function cases(layouts = LAYOUTS, style = FULL) {
  const result = [];
  for (const [position, options] of POSITIONS) {
    for (const [layout, extra] of layouts) {
      result.push([
        `${position} ${layout}`,
        { ...options, ...style, ...extra },
      ]);
    }
  }
  return result;
}

export function hashes() {
  const result = {};
  for (const [key, options] of cases()) {
    result[`${key} svg`] = hash(TPStoSVGString({ ...options }));
    result[`${key} png`] = hash(TPStoCanvas({ ...options }).toBuffer());
  }
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL("./verticalLayoutStyle.json", import.meta.url);
  const fixture = { canary: canary(), hashes: hashes() };
  writeFileSync(file, JSON.stringify(fixture, null, 2) + "\n");
  console.log(`Wrote ${fileURLToPath(file)}`);
}
