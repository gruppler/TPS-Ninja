const {
  normalizeBoardTransform,
  transformBoardXY,
} = require("./boardTransform");

const pieceSizes = {
  xs: 12,
  sm: 24,
  md: 48,
  lg: 96,
  xl: 192,
};

const textSizes = {
  xs: 0.1875,
  sm: 0.21875,
  md: 0.25,
  lg: 0.3,
  xl: 0.4,
};

function computeCanvasDimensions(pieceSize, board, options, theme) {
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

  const axisSize =
    options.axisLabels && !options.axisLabelsSmall
      ? Math.round(fontSize * 1.5)
      : 0;

  const boardSize = squareSize * board.size;
  const unplayedWidth =
    options.unplayedPieces && !options.verticalLayout
      ? Math.round(squareSize * 1.75)
      : 0;
  const unplayedHeight =
    options.unplayedPieces && options.verticalLayout ? squareSize : 0;

  const width = unplayedWidth + axisSize + boardSize + padding * 2;
  const height =
    headerHeight +
    axisSize +
    boardSize +
    unplayedHeight +
    getReserveGapExtra(options, { axisSize, padding }) +
    padding * 2;

  return { width, height };
}

// The gap between the board's bottom edge and the reserve panel's top edge,
// where the large x-axis letters sit between them (vertical layout, reserves):
// the letters' height and the padding. Zero where the panel joins the board.
function getReserveGap(options, { axisSize, padding }) {
  return options.verticalLayout && options.unplayedPieces && axisSize
    ? axisSize + padding
    : 0;
}

// How much taller the gap makes the image than the letters' height alone
function getReserveGapExtra(options, { axisSize, padding }) {
  const gap = getReserveGap(options, { axisSize, padding });
  return gap ? gap - axisSize : 0;
}

// Where the letters in that gap are centred, below the board's bottom edge:
// the gap's middle, which centres their line box, as the row numbers are
function getReserveLettersY(options, { axisSize, padding }) {
  return getReserveGap(options, { axisSize, padding }) / 2;
}

// The panel behind the unplayed pieces: beside the board, or below it in
// vertical layout, joined to the board's edge as one rounded shape. In
// vertical layout with the large axis labels, the x-axis letters sit directly
// under the board instead, and the panel below them (the letters' height and
// the padding lower) is a rounded rectangle of its own.
function getUnplayedPanelRect(
  options,
  {
    padding,
    axisSize,
    headerHeight,
    boardSize,
    boardRadius,
    unplayedWidth,
    unplayedHeight,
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
      getReserveGap(options, { axisSize, padding }),
    width: boardSize,
    height: unplayedHeight,
    corners: joined
      ? { bl: boardRadius, br: boardRadius }
      : { tl: boardRadius, tr: boardRadius, bl: boardRadius, br: boardRadius },
    joined,
  };
}

function coordToCanvas(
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
function getStackOffset(piece, board, pieceSpacing) {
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
function getPieceStrokeWidth(borderWidth, squareSize) {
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
function getPieceRing(squareSize, strokeWidth, pieceRadius, wallSize) {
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

function withAlpha(color, alpha) {
  return color.substring(0, 7) + Math.round(256 * alpha).toString(16);
}

function limitText(ctx, text, width) {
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

function roundRect(ctx, x, y, width, height, radius) {
  let radii = {
    tl: 0,
    tr: 0,
    bl: 0,
    br: 0,
  };
  if (typeof radius === "object") {
    for (let side in radius) {
      radii[side] = radius[side];
    }
  } else {
    for (let side in radii) {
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
function getHighlighter(options, size) {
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

exports.pieceSizes = pieceSizes;
exports.textSizes = textSizes;
exports.computeCanvasDimensions = computeCanvasDimensions;
exports.coordToCanvas = coordToCanvas;
exports.getStackOffset = getStackOffset;
exports.getPieceStrokeWidth = getPieceStrokeWidth;
exports.getPieceRing = getPieceRing;
exports.withAlpha = withAlpha;
exports.limitText = limitText;
exports.roundRect = roundRect;
exports.getReserveGap = getReserveGap;
exports.getReserveGapExtra = getReserveGapExtra;
exports.getReserveLettersY = getReserveLettersY;
exports.getUnplayedPanelRect = getUnplayedPanelRect;
exports.getHighlighter = getHighlighter;
