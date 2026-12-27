// Drawn arrows (options.arrows): each { from, to, color } is drawn as a
// suggestion arrow is, in its own color with an outline, without pickup or
// drop-count markers, at options.arrowOpacity. Arrows along the same line
// fan out side by side, and the squares are those of the untransformed
// board (as PTN Ninja stores them), so a transform turns them with the board.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString } = require("../src");
const { annotationBorderColor, lighten } = require("../src/colors");
const { sanitizeOptions } = require("../src/options");
const { themes } = require("../src/themes");

// An empty 5x5 board but for one stack of two on c3
const TPS = "x5/x5/x2,12,x2/x5/x5 1 3";
const EMPTY = "x5/x5/x5/x5/x5 1 1";

const attrs = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );

// Each drawn arrow's group: its opacity and the elements in it, in order
function arrowGroups(svg, colors) {
  const groups = [];
  for (const [, open, body] of svg.matchAll(
    /(<g[^>]*>)((?:(?!<g\b).)*?)<\/g>/g,
  )) {
    const elements = [
      ...body.matchAll(/<(line|polygon|circle|text)\b[^>]*>/g),
    ].map(([tag, name]) => ({ name, ...attrs(tag) }));
    if (elements.some((e) => colors.includes(e.fill || e.stroke))) {
      groups.push({ opacity: attrs(open).opacity, elements });
    }
  }
  return groups;
}

const render = (options) => TPStoSVGString({ tps: TPS, ...options });

test("an arrow is an outlined shaft and head in its color, with no markers", () => {
  const svg = render({ arrows: [{ from: "a2", to: "a5", color: "#ff0000" }] });
  const groups = arrowGroups(svg, ["#ff0000"]);
  assert.equal(groups.length, 1);
  const [{ opacity, elements }] = groups;
  assert.equal(opacity, "0.75");
  assert.deepEqual(
    elements.map((e) => e.name),
    ["line", "polygon", "line"],
  );
  const [border, head, shaft] = elements;
  const outline = annotationBorderColor("#ff0000");
  assert.equal(border.stroke, outline);
  assert.equal(head.fill, "#ff0000");
  assert.equal(head.stroke, outline);
  assert.equal(shaft.stroke, "#ff0000");
  // The outline is wider than the shaft on both sides
  assert.ok(Number(border["stroke-width"]) > Number(shaft["stroke-width"]));
  // Up the a file: one x, from low on the page to high
  assert.equal(shaft.x1, shaft.x2);
  assert.ok(Number(shaft.y1) > Number(shaft.y2));
});

test("arrowOpacity sets the arrows' opacity", () => {
  const arrows = [{ from: "a2", to: "a5", color: "#ff0000" }];
  assert.equal(
    arrowGroups(render({ arrows, arrowOpacity: 40 }), ["#ff0000"])[0].opacity,
    "0.4",
  );
  // Fully opaque needs no attribute
  assert.equal(
    arrowGroups(render({ arrows, arrowOpacity: 100 }), ["#ff0000"])[0].opacity,
    undefined,
  );
  // Given as a string, as in a link
  assert.equal(
    arrowGroups(render({ arrows, arrowOpacity: "50" }), ["#ff0000"])[0].opacity,
    "0.5",
  );
});

test("a see-through color fades the whole arrow, its outline with it", () => {
  // 0x33 is a fifth
  const arrows = [{ from: "b1", to: "b5", color: "#ff000033" }];
  const svg = TPStoSVGString({ tps: EMPTY, arrows, arrowOpacity: 50 });
  const [{ opacity, elements }] = arrowGroups(svg, ["#ff0000"]);
  assert.ok(Math.abs(Number(opacity) - 0.1) < 0.001, opacity);
  assert.equal(elements[0].stroke, annotationBorderColor("#ff0000"));

  // In the PNG, the shaft's middle is a tenth of the way to red
  const shaft = elements[2];
  const x = Math.round(Number(shaft.x1));
  const y = Math.round((Number(shaft.y1) + Number(shaft.y2)) / 2);
  const pixel = (options) => [
    ...TPStoCanvas({ tps: EMPTY, ...options }).ctx.getImageData(x, y, 1, 1)
      .data,
  ];
  const board = pixel({});
  const drawn = pixel({ arrows, arrowOpacity: 50 });
  [255, 0, 0].forEach((c, i) =>
    assert.ok(
      Math.abs(drawn[i] - (board[i] * 0.9 + c * 0.1)) <= 2,
      `channel ${i}: ${drawn[i]}`,
    ),
  );
});

test("arrows along the same line fan out side by side", () => {
  const svg = render({
    arrows: [
      { from: "b1", to: "b4", color: "#ff0000" },
      { from: "b2", to: "b5", color: "#0000ff" },
    ],
  });
  const x = (color) =>
    Number(
      arrowGroups(svg, [color])[0].elements.find(
        (e) => e.name === "line" && e.stroke === color,
      ).x1,
    );
  assert.ok(Math.abs(x("#ff0000") - x("#0000ff")) > 1);

  // Apart, on different files, they share none
  const apart = render({
    arrows: [
      { from: "a1", to: "a3", color: "#ff0000" },
      { from: "b1", to: "b3", color: "#0000ff" },
    ],
  });
  const shaftX = (color) =>
    Number(
      arrowGroups(apart, [color])[0].elements.find(
        (e) => e.name === "line" && e.stroke === color,
      ).x1,
    );
  const square = shaftX("#0000ff") - shaftX("#ff0000");
  // Exactly a square apart: neither moved off its file's center
  const lone = render({ arrows: [{ from: "a1", to: "a3", color: "#ff0000" }] });
  const loneX = Number(
    arrowGroups(lone, ["#ff0000"])[0].elements.find(
      (e) => e.name === "line" && e.stroke === "#ff0000",
    ).x1,
  );
  assert.equal(shaftX("#ff0000"), loneX);
  assert.ok(square > 0);
});

test("squares are of the untransformed board, so arrows turn with it", () => {
  const shaft = (svg) =>
    arrowGroups(svg, ["#ff0000"])[0].elements.find(
      (e) => e.name === "line" && e.stroke === "#ff0000",
    );
  // Turned half way round, a1 is where e5 was
  const turned = shaft(
    TPStoSVGString({
      tps: EMPTY,
      transform: [2, 0],
      arrows: [{ from: "a1", to: "a3", color: "#ff0000" }],
    }),
  );
  const plain = shaft(
    TPStoSVGString({
      tps: EMPTY,
      arrows: [{ from: "e5", to: "e3", color: "#ff0000" }],
    }),
  );
  for (const key of ["x1", "y1", "x2", "y2"]) {
    assert.ok(
      Math.abs(Number(turned[key]) - Number(plain[key])) < 0.01,
      `${key}: ${turned[key]} vs ${plain[key]}`,
    );
  }
});

test("an arrow starting on a stack starts above it, as a suggestion's does", () => {
  const start = (tps) =>
    Number(
      arrowGroups(
        TPStoSVGString({
          tps,
          arrows: [{ from: "c3", to: "c5", color: "#ff0000" }],
        }),
        ["#ff0000"],
      )[0].elements[2].y1,
    );
  // c3 holds two pieces in TPS, none in EMPTY: the shaft starts higher up
  assert.ok(start(TPS) < start(EMPTY));
});

test("arrows that can't be drawn are left out", () => {
  const svg = render({
    arrows: [
      { from: "a1", to: "b2", color: "#ff0000" }, // diagonal
      { from: "a1", to: "a7", color: "#ff0000" }, // off a 5x5 board
      { from: "c3", to: "c3", color: "#ff0000" }, // no length
      { from: "z1", to: "a1", color: "#ff0000" }, // not a square
      { from: "d1", to: "d4", color: "#0000ff" },
      { from: "d1", to: "d4", color: "#0000ff" }, // the same one again
    ],
  });
  assert.equal(arrowGroups(svg, ["#ff0000"]).length, 0);
  assert.equal(arrowGroups(svg, ["#0000ff"]).length, 1);
});

test("arrows can be given as JSON, and bad JSON is an error", () => {
  const options = sanitizeOptions({
    tps: TPS,
    arrows: JSON.stringify([{ from: "a1", to: "a3", color: "#ff0000" }]),
  });
  assert.deepEqual(options.arrows, [
    { from: "a1", to: "a3", color: "#ff0000" },
  ]);
  assert.equal(sanitizeOptions({ arrows: "[]" }).arrows, null);
  assert.throws(() => sanitizeOptions({ arrows: "[{" }), /Invalid arrows/);
});

test("an arrow with no color is drawn in the theme's primary color", () => {
  const primary = themes.find((t) => t.id === "classic").colors.primary;
  const svg = render({ arrows: [{ from: "a2", to: "a5" }] });
  const groups = arrowGroups(svg, [primary]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].elements[1].fill, primary);
});

test("the PNG draws the arrow in its color, at its opacity", () => {
  // Fully opaque, so the shaft's middle is exactly the color
  const options = {
    tps: EMPTY,
    arrows: [{ from: "b1", to: "b5", color: "#ff0000" }],
  };
  const svg = TPStoSVGString({ ...options, arrowOpacity: 100 });
  const shaft = arrowGroups(svg, ["#ff0000"])[0].elements[2];
  const x = Math.round(Number(shaft.x1));
  const y = Math.round((Number(shaft.y1) + Number(shaft.y2)) / 2);

  const pixel = (opacity) => {
    const canvas = TPStoCanvas({ ...options, arrowOpacity: opacity });
    return [...canvas.ctx.getImageData(x, y, 1, 1).data];
  };
  const without = (() => {
    const canvas = TPStoCanvas({ tps: EMPTY });
    return [...canvas.ctx.getImageData(x, y, 1, 1).data];
  })();
  assert.deepEqual(pixel(100), [255, 0, 0, 255]);
  // Half opaque: halfway between the board and red
  const half = pixel(50);
  [255, 0, 0].forEach((c, i) =>
    assert.ok(
      Math.abs(half[i] - (without[i] + c) / 2) <= 2,
      `channel ${i}: ${half[i]}`,
    ),
  );
});

test("the outline is darker around a light color and lighter around a very dark one", () => {
  // As PTN Ninja's annotationBorderColor: by luminosity, 35% toward white
  // under 0.06, 50% toward black up to 0.4, 35% toward black above
  assert.equal(lighten("#ff0000", -50), "#800000");
  assert.equal(annotationBorderColor("#ff0000"), "#800000");
  assert.equal(annotationBorderColor("#ffff00"), lighten("#ffff00", -35));
  assert.equal(annotationBorderColor("#000000"), lighten("#000000", 35));
  assert.equal(annotationBorderColor("#000000"), "#595959");
});
