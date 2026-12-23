import { createCanvas } from "canvas";
import { normalizeBoardTransform, transformBoardXY } from "./boardTransform.js";

export const pieceSizes = {
  xs: 12,
  sm: 24,
  md: 48,
  lg: 96,
  xl: 192,
};

export const textSizes = {
  xs: 0.1875,
  sm: 0.21875,
  md: 0.25,
  lg: 0.3,
  xl: 0.4,
};

export function computeCanvasDimensions(pieceSize, board, options, theme) {
  const squareSize = pieceSize * 2;
  const roadSize = Math.round(squareSize * 0.3333);

  const strokeWidth = getPieceStrokeWidth(
    theme.vars["piece-border-width"],
    squareSize,
  );

  const fontSize = (squareSize * textSizes[options.textSize] * board.size) / 5;
  const padding = options.padding ? Math.round(fontSize * 0.5) : 0;

  const flatCounterHeight = options.turnIndicator
    ? Math.round(fontSize * 2)
    : 0;
  const turnIndicatorHeight =
    options.turnIndicator && !options.hideTurnIndicator
      ? Math.round(fontSize * 0.5)
      : 0;
  // In vertical layout the move number gets a row of its own above the
  // header, and the unplayed pieces sit below the board instead of beside it
  const moveNumberRowHeight =
    options.verticalLayout && options.moveNumber && options.unplayedPieces
      ? Math.round(fontSize * 1.5)
      : 0;
  const headerHeight =
    moveNumberRowHeight + flatCounterHeight + turnIndicatorHeight;

  const { axisSize, fullBands } = getAxisBands(options, board, {
    fontSize,
    squareSize,
    padding,
  });

  const boardSize = squareSize * board.size;
  const unplayedWidth =
    options.unplayedPieces && !options.verticalLayout
      ? Math.round(squareSize * 1.75)
      : 0;
  const unplayedHeight = getUnplayedHeight(options, squareSize);

  const width = unplayedWidth + axisSize + boardSize + padding * 2;
  const height =
    headerHeight +
    axisSize +
    boardSize +
    unplayedHeight +
    getReserveGapExtra(options, { axisSize, padding, fullBands }) +
    padding * 2;

  return { width, height };
}

// The gap between the board's bottom edge and the reserve panel's top edge,
// where the large x-axis letters sit between them (vertical layout, reserves):
// the letters' height and the padding, or under the Full vertical layout
// style, its own (getFullBands). Zero where the panel joins the board.
export function getReserveGap(options, { axisSize, padding, fullBands }) {
  if (fullBands) {
    return fullBands.gap;
  }
  return options.verticalLayout && options.unplayedPieces && axisSize
    ? axisSize + padding
    : 0;
}

// How much taller the gap makes the image than the letters' height alone
export function getReserveGapExtra(options, { axisSize, padding, fullBands }) {
  const gap = getReserveGap(options, { axisSize, padding, fullBands });
  return gap ? gap - axisSize : 0;
}

// The vertical layout's two styles, as PTN Ninja's Vertical Layout Style
// names them: "compact", the panel a square deep and the gap above it the
// letters' height and the padding; and "full", which lays the image out as
// PTN Ninja's 2D board does under Full (Board.vue's fullLayout), the way its
// 3D board is laid out. Either applies only to the vertical layout.
export const isFullLayout = (options) =>
  Boolean(options.verticalLayout && options.verticalLayoutStyle === "full");

// Full's proportions, from PTN Ninja (paths under its src/):
// - the panel under the board, in squares: components/board/boardSize.js's
//   UNPLAYED, which Board.vue's reserveDepth gives the panel under Full
export const FULL_RESERVE_DEPTH = 1.75;
// - how far the 3D board's frame reaches past the board, in squares:
//   scene3d/dimensions.js's FRAME_MARGIN, which bounds the numbers' band
//   (utils/frameBands.js's rankMargin and even; scene3d/layout.js's
//   withLabels)
export const FULL_FRAME_MARGIN = 0.3;
// - the least gap between the board and the panel, in ems: Board.vue's
//   $gap-rows, the 2D board's own gap, which Full only ever makes taller
//   (utils/frameBands.js's settled)
export const FULL_GAP_EM = 2;

// How deep the panel under the board is, in px: a square, or Full's
export function getUnplayedHeight(options, squareSize) {
  if (!options.unplayedPieces || !options.verticalLayout) {
    return 0;
  }
  return isFullLayout(options)
    ? Math.round(squareSize * FULL_RESERVE_DEPTH)
    : squareSize;
}

// The axis labels, as the board's transform orders them: the letters (or
// numbers) under the board, and the numbers (or letters) beside it
export function getAxisLabels(options, size) {
  const cols = "abcdefgh".substring(0, size).split("");
  const rows = "12345678".substring(0, size).split("");
  const yAxis = options.transform[0] % 2 ? cols : rows;
  if (options.transform[0] === 1 || options.transform[0] === 2) {
    yAxis.reverse();
  }
  const xAxis = options.transform[0] % 2 ? rows : cols;
  if (
    options.transform[1]
      ? options.transform[0] === 0 || options.transform[0] === 1
      : options.transform[0] === 2 || options.transform[0] === 3
  ) {
    xAxis.reverse();
  }
  return { xAxis, yAxis };
}

// Text measured in the labels' font, as both renderers draw it (SvgBuilder
// measures through node-canvas too)
let measureContext = null;
function measureLabel(font, text) {
  if (!measureContext) {
    measureContext = createCanvas(1, 1).getContext("2d");
  }
  measureContext.font = font;
  return measureContext.measureText(text);
}

// How wide the column of the large axis labels beside the board is (the
// image's axis size; under the board too, where no reserve lies between):
// 1.5 em (PTN Ninja's boardSize.js AXIS), or none. In either vertical layout
// style: under Full, PTN Ninja's 2D board keeps its numbers' column as
// Compact has it. With it, `fullBands` (getFullBands), or null.
export function getAxisBands(
  options,
  board,
  { fontSize, squareSize, padding },
) {
  const axisSize =
    options.axisLabels && !options.axisLabelsSmall
      ? Math.round(fontSize * 1.5)
      : 0;
  return {
    axisSize,
    fullBands: getFullBands(options, board, {
      fontSize,
      squareSize,
      padding,
      axisSize,
    }),
  };
}

// Under Full, with the large axis labels between the board and the panel
// (the reserve under the board), the gap between the two, in px, as PTN
// Ninja's 2D board has it under Full: the gap its 3D board has there, which
// is as tall as the 3D frame's band for the numbers is wide (Craig,
// 2026-12-07: "Grow letters' gap"; utils/frameBands.js's settled and
// gapExtra, Board.vue's ownGapFrame). That band is the numbers' column (the
// axis size) and as much frame past it as lies between the widest number's
// line and the board, trimmed to the frame's margin, but no narrower than
// the margin less the column (frameBands.js's even and rankMargin;
// scene3d/layout.js's withLabels). The gap is never less than the 2D
// board's own, 2 em. The band is the gap's height alone: the 2D board, and
// so the image, keeps its numbers' column and their place in it.
// Null for any other layout. `ink`: how tall a letter with an ascender is,
// from its top to its baseline (utils/letterInk.js): the letters in the gap
// are centred by it, as much space above their ink as below (Craig,
// 2026-12-09).
export function getFullBands(
  options,
  board,
  { fontSize, squareSize, axisSize },
) {
  if (!isFullLayout(options) || !options.unplayedPieces || !axisSize) {
    return null;
  }
  const font = `${fontSize}px ${options.font}`;
  const { yAxis } = getAxisLabels(options, board.size);
  const rankWidth = Math.max(
    ...yAxis.map((text) => measureLabel(font, text).width),
  );
  const column = axisSize;
  const margin = FULL_FRAME_MARGIN * squareSize;
  // (even: the frame past the column, as much as between the numbers and
  // the board, trimmed to the margin, but no narrower than a band with no
  // numbers would leave)
  const beside = Math.max(
    Math.min(column - rankWidth, margin),
    margin - column,
  );
  return {
    gap: Math.max(
      Math.round(column + beside),
      Math.round(fontSize * FULL_GAP_EM),
    ),
    ink: measureLabel(font, "b").actualBoundingBoxAscent,
  };
}

// Under Full, the letters' baseline below the board's bottom edge: half the
// height of a letter with an ascender below the gap's middle, so that its
// ink is in the middle (PTN Ninja's Board.vue .x-axis strut; labels.js paint)
export const getFullLettersBaseline = ({ gap, ink }) => gap / 2 + ink / 2;

// Where an unplayed piece's centre lies in the vertical layout, in px: `along`
// its player's line, from 0 (its near end, or the panel's middle) to 1 (its
// capstones, at the far end; drawUnplayedPieces' ratio), on `stackColor`'s
// line. Compact: one line, player 1's half to the left of the middle and
// player 2's to the right. Full (PTN Ninja's Piece.vue unplayedX and
// unplayedY under Full): each player's line across the panel, its left end
// to its capstones at the right (Craig, 2026-12-10: "They should be on the
// right side"), player 1's at the panel's top and player 2's three quarters
// of a square lower, as the horizontal layout's two columns are apart.
export function getVerticalReserveCentre(
  options,
  size,
  along,
  stackColor,
  { squareSize, boardLeftX, panel, unplayedHeight },
) {
  if (isFullLayout(options)) {
    return {
      x: Math.round(boardLeftX + ((size - 1) * along + 0.5) * squareSize),
      y: Math.round(panel.y + (0.5 + 0.75 * (stackColor === 2)) * squareSize),
    };
  }
  const scale = size / 2 - 1 + 0.125;
  const xBase = scale * along;
  const xInSquares =
    stackColor === 1 ? scale - xBase : size / 2 - 0.125 + xBase;
  return {
    x: Math.round(boardLeftX + xInSquares * squareSize + squareSize / 2),
    y: Math.round(panel.y + unplayedHeight / 2),
  };
}

// Where the letters in that gap are centred, below the board's bottom edge:
// the gap's middle, which centres their line box, as the row numbers are
export function getReserveLettersY(options, { axisSize, padding }) {
  return getReserveGap(options, { axisSize, padding }) / 2;
}

// The panel behind the unplayed pieces: beside the board, or below it in
// vertical layout, joined to the board's edge as one rounded shape. In
// vertical layout with the large axis labels, the x-axis letters sit directly
// under the board instead, and the panel below them (the letters' height and
// the padding lower) is a rounded rectangle of its own.
export function getUnplayedPanelRect(
  options,
  {
    padding,
    axisSize,
    headerHeight,
    boardSize,
    boardRadius,
    unplayedWidth,
    unplayedHeight,
    fullBands,
  },
) {
  if (!options.verticalLayout) {
    return {
      x: padding + axisSize + boardSize,
      y: padding + headerHeight,
      width: unplayedWidth,
      height: boardSize,
      corners: { tr: boardRadius, br: boardRadius },
      joined: true,
    };
  }
  const joined = !axisSize;
  return {
    x: padding + axisSize,
    y:
      padding +
      headerHeight +
      boardSize +
      getReserveGap(options, { axisSize, padding, fullBands }),
    width: boardSize,
    height: unplayedHeight,
    corners: joined
      ? { bl: boardRadius, br: boardRadius }
      : { tl: boardRadius, tr: boardRadius, bl: boardRadius, br: boardRadius },
    joined,
  };
}

export function coordToCanvas(
  coord,
  { size, transform, squareSize, padding, axisSize, headerHeight },
) {
  const bx = "abcdefgh".indexOf(coord[0]);
  const by = parseInt(coord.slice(1), 10) - 1;
  const { x: col, y: row } = transformBoardXY(
    bx,
    by,
    size,
    transform || [0, 0],
  );

  return {
    x: padding + axisSize + col * squareSize + squareSize / 2,
    y: padding + headerHeight + (size - 1 - row) * squareSize + squareSize / 2,
  };
}

// Where a played piece sits in its stack: how far above the square's center
// it's drawn, and whether it's beyond the carry limit, where pieces are drawn
// as tabs beside the stack. Null for a piece buried too deep in a very tall
// stack to be drawn at all.
export function getStackOffset(piece, board, pieceSpacing) {
  const pieces = piece.square.pieces;
  const z = piece.z();
  const isOverLimit = pieces.length > board.size;
  const isImmovable = isOverLimit && z < pieces.length - board.size;

  let y = -pieceSpacing * z;
  if (isOverLimit && !isImmovable) {
    y += pieceSpacing * (pieces.length - board.size);
  }
  if (piece.isStanding && pieces.length > 1) {
    y += pieceSpacing;
  }
  if (isImmovable) {
    const overflow = Math.max(0, pieces.length - 10 - board.size);
    if (z < overflow) {
      return null;
    }
    y += pieceSpacing * overflow;
  }

  return { y: Math.round(y), isImmovable };
}

// How wide a piece's border is drawn, for the theme's piece-border-width
export function getPieceStrokeWidth(borderWidth, squareSize) {
  return Math.round(borderWidth * squareSize * 0.013);
}

// The ring on a piece of the last ply: the piece's border, in the primary
// colour instead of the border's. It is as wide as the border and lies where
// the border is drawn; a theme without a border gets one as wide as the
// thinnest border (a piece-border-width of 1, and at least 1px), inside the
// piece's edge. It is drawn over the piece as layers filled in the piece's
// shape, each inset from the shape's path (where its border is stroked) and
// with its own corner radius: the ring, then the fill inside it, with the
// corners an unringed piece's fill has, the ring's concentric with them. A
// standing stone keeps a third of its width unringed.
export function getPieceRing(squareSize, strokeWidth, pieceRadius, wallSize) {
  const edge = strokeWidth / 2;
  // Concentric corners, from the fill's, which an unringed piece has too
  const fillRadius = Math.max(0, pieceRadius - edge);
  const layers = (width) => ({
    width,
    // The piece under the ring takes the ring's outer corners, so that none
    // of it shows past them: this is the corner of its path
    pathRadius: Math.max(0, fillRadius + width - edge),
    layers: [
      { color: "primary", inset: -edge, radius: fillRadius + width },
      { color: "fill", inset: width - edge, radius: fillRadius },
    ],
  });
  const width = strokeWidth || Math.max(1, getPieceStrokeWidth(1, squareSize));
  return {
    piece: layers(width),
    wall: layers(Math.min(width, (wallSize + strokeWidth) / 3)),
  };
}

export function withAlpha(color, alpha) {
  return color.substring(0, 7) + Math.round(256 * alpha).toString(16);
}

export function limitText(ctx, text, width) {
  const suffix = "…";
  if (width <= 0) {
    return "";
  }
  if (width >= ctx.measureText(text).width) {
    return text;
  }
  do {
    text = text.substring(0, text.length - 1);
  } while (text.length && ctx.measureText(text + suffix).width >= width);
  return text + suffix;
}

export function roundRect(ctx, x, y, width, height, radius) {
  const radii = {
    tl: 0,
    tr: 0,
    bl: 0,
    br: 0,
  };
  if (typeof radius === "object") {
    for (const side in radius) {
      radii[side] = radius[side];
    }
  } else {
    for (const side in radii) {
      radii[side] = radius;
    }
  }

  ctx.beginPath();
  ctx.moveTo(x + radii.tl, y);
  ctx.lineTo(x + width - radii.tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radii.tr);
  ctx.lineTo(x + width, y + height - radii.br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radii.br, y + height);
  ctx.lineTo(x + radii.bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radii.bl);
  ctx.lineTo(x, y + radii.tl);
  ctx.quadraticCurveTo(x, y, x + radii.tl, y);
  ctx.closePath();
}

const highlighterCache = new WeakMap();

// The highlighter's colors by square of the board as drawn. Its squares are
// those of the untransformed board, as the hl ply's and the arrows' are, so
// a transform moves them with the pieces.
export function getHighlighter(options, size) {
  const highlighter = options.highlighter;
  if (!highlighter) {
    return null;
  }
  const [rotate, flip] = normalizeBoardTransform(options.transform);
  if (!rotate && !flip) {
    return highlighter;
  }
  const key = `${size}:${rotate}:${flip}`;
  const cached = highlighterCache.get(highlighter);
  if (cached && cached.key === key) {
    return cached.squares;
  }
  const squares = {};
  for (const coord in highlighter) {
    const x = "abcdefgh".indexOf(coord[0]);
    const y = parseInt(coord.slice(1), 10) - 1;
    if (x < 0 || isNaN(y)) {
      continue;
    }
    const t = transformBoardXY(x, y, size, [rotate, flip]);
    squares["abcdefgh"[t.x] + (t.y + 1)] = highlighter[coord];
  }
  highlighterCache.set(highlighter, { key, squares });
  return squares;
}
