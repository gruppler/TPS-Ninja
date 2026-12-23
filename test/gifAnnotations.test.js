// A GIF's highlights and arrows by frame (highlighterByFrame, arrowsByFrame),
// indexed as suggestionsByFrame: index 0 for the first position, then one
// for each ply's position. Each frame draws only its own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import GIFEncoder from "gif-encoder-2";
import { TPStoGIF, TPStoSVGString } from "../src/index.js";

const EMPTY = "x5/x5/x5/x5/x5 1 1";
const RED = "#ff0000";
const BLUE = "#0000ff";

// The middle of a square of the image, from where the SVG draws its
// highlight (the PNG and the SVG share a layout)
function squareCenter(coord) {
  const svg = TPStoSVGString({ tps: EMPTY, highlighter: { [coord]: RED } });
  const tag = [...svg.matchAll(/<rect\b[^>]*>/g)]
    .map(([t]) => t)
    .find((t) => {
      const fill = (t.match(/fill="#([0-9a-f]{6})"/) || [])[1];
      if (!fill) return false;
      const [r, g, b] = [0, 2, 4].map((i) =>
        parseInt(fill.slice(i, i + 2), 16),
      );
      return r > g + 60 && r > b + 60;
    });
  const a = Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );
  return {
    x: Math.round(Number(a.x) + Number(a.width) / 2),
    y: Math.round(Number(a.y) + Number(a.height) / 2),
  };
}

// Renders a GIF, reading the given points of each frame as it's added
function framePixels(options, points) {
  const frames = [];
  const addFrame = GIFEncoder.prototype.addFrame;
  GIFEncoder.prototype.addFrame = function (ctx) {
    frames.push(
      points.map(({ x, y }) => [...ctx.getImageData(x, y, 1, 1).data]),
    );
    return addFrame.call(this, ctx);
  };
  try {
    TPStoGIF({ tps: EMPTY, ...options }, new PassThrough());
  } finally {
    GIFEncoder.prototype.addFrame = addFrame;
  }
  return frames;
}

const reddish = ([r, g, b]) => r > g + 80 && r > b + 80;
const bluish = ([r, g, b]) => b > r + 80 && b > g + 80;

test("each frame draws its own highlights", () => {
  const a1 = squareCenter("a1");
  const frames = framePixels(
    {
      plies: ["c3", "c4"],
      highlighterByFrame: [null, { a1: RED }, null],
    },
    [a1],
  );
  assert.equal(frames.length, 3);
  assert.deepEqual(
    frames.map(([pixel]) => reddish(pixel)),
    [false, true, false],
  );
});

test("each frame draws its own arrows, given as JSON too", () => {
  const b2 = squareCenter("b2");
  const frames = framePixels(
    {
      plies: ["c3", "c4"],
      arrowOpacity: 100,
      arrowsByFrame: JSON.stringify([
        [{ from: "b1", to: "b4", color: BLUE }],
        null,
        [{ from: "b1", to: "b4", color: BLUE }],
      ]),
    },
    [b2],
  );
  assert.deepEqual(
    frames.map(([pixel]) => bluish(pixel)),
    [true, false, true],
  );
});

test("without them, a GIF draws the highlighter it's given on every frame", () => {
  const a1 = squareCenter("a1");
  const frames = framePixels(
    { plies: ["c3", "c4"], highlighter: { a1: RED } },
    [a1],
  );
  assert.deepEqual(
    frames.map(([pixel]) => reddish(pixel)),
    [true, true, true],
  );
});
