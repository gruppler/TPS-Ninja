// The counts along a suggested stack move's arrow. Each drop's count is in
// the colour of the player whose piece ends up on top of what's dropped on
// that square: the pieces carried are the source's top pieces, dealt out from
// the bottom. A drop along the way is a disc filled and bordered as that
// player's flat, its digit in that player's text colour, and it's drawn over
// the arrow's line, so that its border is whole where the line crosses it.
// The last drop's count, bare in the arrowhead, takes its player's text
// colour too, and the count picked up stays the mover's.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { TPStoCanvas, TPStoSVGString } = require("../src");
const { themes } = require("../src/themes");

// Classic, with a colour of its own for each player's flats and borders:
// player 1's flats light, taking dark text, and player 2's dark
const COLORS = {
  player1flat: "#f0e0d1",
  player1border: "#a00004",
  player2flat: "#201030",
  player2border: "#b00004",
};
const theme = JSON.parse(
  JSON.stringify(themes.find((t) => t.id === "classic")),
);
theme.id = "distinct";
Object.assign(theme.colors, COLORS);
const flat = (player) => COLORS[`player${player}flat`];
const border = (player) => COLORS[`player${player}border`];
const text = (player) =>
  player === 1 ? theme.colors.textDark : theme.colors.textLight;

const IMAGE_SIZE = "xl";
// The square size of an "xl" image of a 6x6 board
const SQUARE = 2 * Math.round((192 * 5) / 6);

// A stack on a3, listed from the bottom, with its top piece's player to move
const options = (stack, ptn) => ({
  tps: `x6/x6/x6/${stack},x5/x6/x6 ${stack.slice(-1)} 10`,
  imageSize: IMAGE_SIZE,
  theme: JSON.stringify(theme),
  suggestions: [{ ptn }],
});

const attrs = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]),
  );

// The arrow of the only suggestion drawn: its drops' discs and its counts, in
// drawing order, and where in that order its line is drawn
function arrow(stack, ptn) {
  const svg = TPStoSVGString(options(stack, ptn));
  const mover = Number(stack.slice(-1));
  const elements = [
    ...svg.matchAll(/<(line|polygon|circle)\b[^>]*>|<text\b[^>]*>([^<]*)</g),
  ].map(([tag, name, content], order) => ({
    ...attrs(tag),
    name: name || "text",
    content,
    order,
  }));
  const line = elements
    .filter((el) => el.name === "line" && el.stroke === flat(mover))
    .pop();
  assert.ok(line, "the arrow's line");
  const discs = elements.filter(
    (el) => el.name === "circle" && Math.abs(el.r - SQUARE * 0.08) < 1e-6,
  );
  // The counts are the texts drawn after the line, each as big as a count
  const counts = elements.filter(
    (el) =>
      el.name === "text" &&
      el.order > line.order &&
      Number(el["font-size"]) === Math.round(SQUARE * 0.1),
  );
  return { line, discs, counts };
}

// The disc and count of each drop along the way, with the players expected
function assertDrops(a, mover, players) {
  const [pickup, ...drops] = a.counts;
  assert.equal(pickup.fill, text(mover), "the count picked up is the mover's");
  assert.equal(drops.length, players.length);
  assert.equal(a.discs.length, players.length - 1);
  players.forEach((player, i) => {
    assert.equal(drops[i].fill, text(player), `drop ${i + 1}'s count`);
    const disc = a.discs[i];
    if (!disc) return;
    assert.equal(disc.fill, flat(player), `drop ${i + 1}'s disc`);
    assert.equal(disc.stroke, border(player), `drop ${i + 1}'s border`);
    assert.equal(disc.cx, drops[i].x, "the count is on its disc");
    assert.equal(disc.cy, drops[i].y, "the count is on its disc");
    assert.ok(
      disc.order > a.line.order,
      `drop ${i + 1}'s disc is over the line, its border whole`,
    );
  });
}

for (const [mover, other] of [
  [1, 2],
  [2, 1],
]) {
  test(`player ${mover}'s spread of mixed pieces has each drop's count in the colour of the piece on top of it`, () => {
    // The four carried, from the bottom: the mover's, the other's two, the
    // mover's. Dealt 1, 2, 1: the mover's, the other's, the mover's on top
    const stack = [other, mover, other, other, mover].join("");
    const a = arrow(stack, "4a3>121");
    assert.deepEqual(
      a.counts.map((count) => count.content),
      ["4", "1", "2", "1"],
    );
    assertDrops(a, mover, [mover, other, mover]);
  });

  test(`player ${mover}'s spread of mixed pieces has each player's disc, its border whole, in a PNG`, () => {
    const stack = [other, mover, other, other, mover].join("");
    const a = arrow(stack, "4a3>121");
    const ctx = TPStoCanvas(options(stack, "4a3>121")).getContext("2d");
    const hex = (x, y) =>
      "#" +
      [...ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data]
        .slice(0, 3)
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("");
    // Within each disc, below its digit, where the line would cross it
    const players = [mover, other];
    const flats = [flat(1), flat(2)];
    a.discs.forEach((disc, i) => {
      assert.equal(
        hex(Number(disc.cx) + SQUARE * 0.06, disc.cy),
        flat(players[i]),
        `drop ${i + 1}'s disc`,
      );
    });
    // Each disc's border is whole where the line crosses it: at its edge,
    // on the line's axis, something lies between the disc's fill and the
    // line that is neither's colour
    a.discs.forEach((disc, i) => {
      for (const side of [-1, 1]) {
        const edge = Number(disc.cx) + side * SQUARE * 0.08;
        assert.ok(
          [-1, 0, 1].some((px) => !flats.includes(hex(edge + px, disc.cy))),
          `drop ${i + 1}'s border where the line crosses it`,
        );
      }
    });
    // And the line itself, between the discs
    assert.equal(
      hex((Number(a.discs[0].cx) + Number(a.discs[1].cx)) / 2, a.discs[0].cy),
      flat(mover),
    );
  });

  test(`player ${mover}'s spread of their own pieces has every count and disc theirs, over the line`, () => {
    const a = arrow(String(mover).repeat(5), "4a3>121");
    assertDrops(a, mover, [mover, mover, mover]);
  });

  test(`player ${mover}'s spread dropping the other player's piece first shows it`, () => {
    // The three carried, from the bottom: the other's, then the mover's two
    const stack = [mover, other, mover, mover].join("");
    assertDrops(arrow(stack, "3a3>12"), mover, [other, mover]);
  });

  test(`player ${mover}'s whole stack moved has no drops' discs, and its count theirs`, () => {
    const a = arrow([other, mover, other, mover].join(""), "4a3>");
    assert.equal(a.discs.length, 0);
    assert.deepEqual(
      a.counts.map((count) => [count.content, count.fill]),
      [["4", text(mover)]],
    );
  });

  test(`player ${mover}'s spread of more pieces than the stack holds has every count theirs`, () => {
    const a = arrow([other, mover].join(""), "4a3>121");
    assertDrops(a, mover, [mover, mover, mover]);
  });
}
