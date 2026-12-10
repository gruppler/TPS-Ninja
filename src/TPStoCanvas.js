import { createCanvas } from "canvas";
import { Board } from "./Board.js";
import { Ply } from "./Ply.js";
import isArray from "lodash-es/isArray.js";
import last from "lodash-es/last.js";
import {
  pieceSizes,
  textSizes,
  computeCanvasDimensions,
  getPieceStrokeWidth,
  getReserveGapExtra,
  getFullBands,
  getUnplayedHeight,
} from "./drawUtils.js";
import { sanitizeOptions } from "./options.js";
import { parseTheme } from "./parseTheme.js";
import { drawHeader } from "./drawHeader.js";
import {
  drawAxisLabels,
  createSquareDrawer,
  drawUnplayedPieces,
} from "./drawBoard.js";
import { drawAnalysis } from "./drawAnalysisPNG.js";

export const TPStoCanvas = function (options = {}) {
  sanitizeOptions(options);
  const theme = parseTheme(options.theme);

  const board = new Board(options);
  if (!board || (board.errors && board.errors.length)) {
    throw new Error(board.errors[0]);
  }

  let hlSquares = [];
  let hlPieces = [];
  let evalText = "";
  let hlPly = null;
  if (options.plies && options.plies.length) {
    const plies = options.plies.map((ply) => board.doPly(ply));
    hlPly = last(plies);
    evalText = hlPly.evalText || "";
    options.plyIsDone = true;
  } else if (options.ply) {
    hlPly = board.doPly(options.ply);
    evalText = hlPly.evalText || "";
    options.plyIsDone = true;
  } else if (options.hl) {
    hlPly = new Ply(options.hl).transform(board.size, options.transform);
  }
  if (hlPly) {
    hlSquares = hlPly.squares;
    if (options.hlPieces) {
      hlPieces = board.getPlyPieces(hlPly, options.plyIsDone);
    }
  }

  // Dimensions
  let pieceSize;
  if (options.imageWidth || options.imageHeight) {
    // Binary search for largest integer pieceSize within constraints
    let low = 10;
    let high = 500;
    let best = low;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const dims = computeCanvasDimensions(mid, board, options, theme);
      const fitsWidth = !options.imageWidth || dims.width <= options.imageWidth;
      const fitsHeight =
        !options.imageHeight || dims.height <= options.imageHeight;

      if (fitsWidth && fitsHeight) {
        best = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    pieceSize = best;
  } else {
    pieceSize = Math.round((pieceSizes[options.imageSize] * 5) / board.size);
  }
  const squareSize = pieceSize * 2;
  const roadSize = Math.round(squareSize * 0.3333);
  const pieceRadius = Math.round(squareSize * 0.05);
  const pieceSpacing = Math.round(squareSize * 0.07);
  const immovableSize = Math.round(squareSize * 0.15);
  const wallSize = Math.round(squareSize * 0.1875);
  const sideCoords = {
    N: [(squareSize - roadSize) / 2, 0],
    S: [(squareSize - roadSize) / 2, squareSize - roadSize],
    E: [squareSize - roadSize, (squareSize - roadSize) / 2],
    W: [0, (squareSize - roadSize) / 2],
  };

  const strokeWidth = getPieceStrokeWidth(
    theme.vars["piece-border-width"],
    squareSize,
  );
  const shadowOffset = strokeWidth / 2 + Math.round(squareSize * 0.02);
  const shadowBlur = strokeWidth + Math.round(squareSize * 0.03);

  const fontSize = (squareSize * textSizes[options.textSize] * board.size) / 5;
  const stackCountFontSize = Math.min(squareSize * 0.18, fontSize);
  const axisLabelFontSize = squareSize * 0.15;
  const padding = options.padding ? Math.round(fontSize * 0.5) : 0;

  const flatCounterHeight = options.turnIndicator
    ? Math.round(fontSize * 2)
    : 0;
  const turnIndicatorHeight =
    options.turnIndicator && !options.hideTurnIndicator
      ? Math.round(fontSize * 0.5)
      : 0;
  const moveNumberRowHeight =
    options.verticalLayout && options.moveNumber && options.unplayedPieces
      ? Math.round(fontSize * 1.5)
      : 0;
  const headerHeight =
    moveNumberRowHeight + flatCounterHeight + turnIndicatorHeight;

  let axisSize =
    options.axisLabels && !options.axisLabelsSmall
      ? Math.round(fontSize * 1.5)
      : 0;
  // Under the Full vertical layout style, the bands for the large axis labels
  // between the board and the reserve panel, and the axis size they give
  const fullBands = getFullBands(options, board, {
    fontSize,
    squareSize,
    padding,
    axisSize,
  });
  if (fullBands) {
    axisSize = fullBands.axisSize;
  }

  const counterRadius = Math.round(flatCounterHeight / 4);
  const boardRadius = Math.round(squareSize / 10);
  const boardSize = squareSize * board.size;
  const unplayedWidth =
    options.unplayedPieces && !options.verticalLayout
      ? Math.round(squareSize * 1.75)
      : 0;
  const unplayedHeight = getUnplayedHeight(options, squareSize);

  const canvasWidth = unplayedWidth + axisSize + boardSize + padding * 2;
  const canvasHeight =
    headerHeight +
    axisSize +
    boardSize +
    unplayedHeight +
    getReserveGapExtra(options, { axisSize, padding, fullBands }) +
    padding * 2;

  if (options.transparent) {
    options.bgAlpha = 0;
  }

  const dims = {
    squareSize,
    pieceSize,
    pieceRadius,
    pieceSpacing,
    immovableSize,
    wallSize,
    roadSize,
    sideCoords,
    strokeWidth,
    shadowOffset,
    shadowBlur,
    fontSize,
    stackCountFontSize,
    axisLabelFontSize,
    padding,
    flatCounterHeight,
    turnIndicatorHeight,
    moveNumberRowHeight,
    headerHeight,
    axisSize,
    counterRadius,
    boardRadius,
    boardSize,
    unplayedWidth,
    unplayedHeight,
    fullBands,
    squareRadius: 0,
    squareMargin: 0,
  };

  // Board style
  switch (theme.boardStyle) {
    case "diamonds1":
      dims.squareRadius = squareSize * 0.1;
      break;
    case "diamonds2":
      dims.squareRadius = squareSize * 0.3;
      break;
    case "diamonds3":
      dims.squareRadius = squareSize * 0.5;
      break;
    case "grid1":
      dims.squareMargin = squareSize * 0.01;
      break;
    case "grid2":
      dims.squareMargin = squareSize * 0.03;
      dims.squareRadius = squareSize * 0.05;
      break;
    case "grid3":
      dims.squareMargin = squareSize * 0.06;
      dims.squareRadius = squareSize * 0.15;
  }

  // Start Drawing
  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext("2d");
  ctx.font = `${fontSize}px ${options.font}`;
  ctx.textDrawingMode = "path";
  ctx.globalAlpha = options.bgAlpha;
  ctx.fillStyle = theme.colors.secondary;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.globalAlpha = 1;

  // Header
  if (options.turnIndicator) {
    options._evalText = evalText;
    drawHeader(ctx, options, board, theme, dims);
  }

  // Axis Labels
  let xAxis = [],
    yAxis = [];
  if (options.axisLabels) {
    ({ xAxis, yAxis } = drawAxisLabels(ctx, options, board, theme, dims));
  }

  // Board Squares & Pieces
  const { drawSquare, drawPiece } = createSquareDrawer(
    ctx,
    options,
    board,
    theme,
    hlSquares,
    hlPieces,
    xAxis,
    yAxis,
    dims,
  );

  board.squares
    .concat()
    .reverse()
    .forEach((row) => row.forEach(drawSquare));

  // Analysis Suggestions
  if (options.suggestions && isArray(options.suggestions)) {
    drawAnalysis(ctx, options, board, theme, dims);
  }

  // Unplayed Pieces
  if (options.unplayedPieces) {
    drawUnplayedPieces(ctx, options, board, theme, drawPiece, dims, hlPieces);
  }

  canvas.ctx = ctx;
  canvas.isGameEnd = board.isGameEnd;
  canvas.linenum = board.linenum;
  canvas.player = board.player;
  canvas.tps = board.getTPS();
  canvas.id = board.result || canvas.tps;
  return canvas;
};
