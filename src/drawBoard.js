import {
  getFullLettersBaseline,
  getFullNumbersX,
  getFullReservePlace,
  getPieceRing,
  getReserveGap,
  getReserveLettersY,
  getStackOffset,
  getUnplayedPanelRect,
  isFullLayout,
  roundRect,
  withAlpha,
} from "./drawUtils.js";
import { isDark, compositeColors } from "./colors.js";
import { drawEvaluationBarCanvas } from "./drawEvaluationBar.js";
import {
  getPieceBorderColor,
  getPieceColor,
  getPieceType,
  isPieceDark,
} from "./themes.js";

export function drawAxisLabels(
  ctx,
  options,
  board,
  theme,
  {
    fontSize,
    squareSize,
    padding,
    axisSize,
    headerHeight,
    boardSize,
    fullBands,
  },
) {
  let cols = "abcdefgh".substring(0, board.size).split("");
  let rows = "12345678".substring(0, board.size).split("");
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

  // Draw large axis labels
  if (!options.axisLabelsSmall) {
    ctx.save();
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = fontSize * 0.05;
    ctx.shadowBlur = fontSize * 0.1;
    ctx.shadowColor =
      theme.secondaryDark || options.bgAlpha < 0.5
        ? theme.colors.textDark
        : theme.colors.textLight;
    ctx.fillStyle =
      theme.secondaryDark || options.bgAlpha < 0.5
        ? theme.colors.textLight
        : theme.colors.textDark;
    // Column labels sit directly under the board. In vertical layout the
    // reserves panel is below them, and they're centred in the gap between
    const gap = getReserveGap(options, { axisSize, padding, fullBands });
    const colLabelY =
      padding +
      headerHeight +
      boardSize +
      (fullBands
        ? getFullLettersBaseline(fullBands)
        : gap
          ? getReserveLettersY(options, { axisSize, padding })
          : padding
            ? (axisSize + padding) / 2
            : axisSize);
    for (let i = 0; i < board.size; i++) {
      const coord = [xAxis[i], yAxis[i]];
      ctx.textBaseline = fullBands
        ? "alphabetic"
        : padding || gap
          ? "middle"
          : "bottom";
      ctx.textAlign = "center";
      ctx.fillText(
        coord[0],
        padding + axisSize + squareSize * i + squareSize / 2,
        colLabelY,
      );
      ctx.textBaseline = "middle";
      ctx.textAlign = padding && !fullBands ? "center" : "left";
      ctx.fillText(
        coord[1],
        fullBands
          ? getFullNumbersX(fullBands)
          : padding
            ? (axisSize + padding) / 2
            : 0,
        padding +
          headerHeight +
          squareSize * (board.size - i - 1) +
          squareSize / 2,
      );
    }
    ctx.restore();
  }

  return { xAxis, yAxis };
}

export function createSquareDrawer(
  ctx,
  options,
  board,
  theme,
  hlSquares,
  hlPieces,
  xAxis,
  yAxis,
  {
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
    stackCountFontSize,
    axisLabelFontSize,
    squareRadius,
    squareMargin,
    padding,
    axisSize,
    headerHeight,
    fontSize,
  },
) {
  const isAxisLabelTextLight = (square) => {
    const isDiamonds3 = theme.boardStyle === "diamonds3";
    const isCheckerDark = theme.boardChecker && !square.isLight;

    // diamonds3: text sits outside the highlight shapes, on the background
    // other styles: text sits inside the shaped area
    let baseColor;
    if (!theme.boardStyle || theme.boardStyle === "blank") {
      baseColor = theme.colors["board" + (isCheckerDark ? 2 : 1)];
    } else if (isDiamonds3) {
      baseColor = theme.colors["board" + (isCheckerDark ? 1 : 2)];
    } else {
      baseColor = theme.colors["board" + (isCheckerDark ? 2 : 1)];
    }

    // For diamonds3, overlays don't cover the text corner, so skip compositing
    if (isDiamonds3) {
      return isDark(baseColor);
    }

    let composited = baseColor;

    // Composite ring color
    if (theme.rings) {
      let ring = square.ring;
      if (theme.fromCenter) {
        ring = Math.round(board.size / 2) - ring + 1;
      }
      if (ring <= theme.rings) {
        composited = compositeColors(
          composited,
          theme.colors["ring" + ring],
          theme.vars["rings-opacity"],
        );
      }
    }

    // Composite highlighter color
    if (options.highlighter && square.coord in options.highlighter) {
      composited = compositeColors(
        composited,
        options.highlighter[square.coord],
        0.75,
      );
    } else if (options.hlSquares && hlSquares.includes(square.coord)) {
      const alphas = [0.4, 0.75];
      if (!options.plyIsDone) alphas.reverse();
      const hlAlpha =
        hlSquares.length > 1 && square.coord === hlSquares[0]
          ? alphas[0]
          : alphas[1];
      composited = compositeColors(composited, theme.colors.primary, hlAlpha);
    }

    return isDark(composited);
  };

  const axisLabelInsetEm = () => {
    if (theme.boardStyle === "diamonds2" || theme.boardStyle === "grid3") {
      return 0.5;
    }
    if (theme.boardStyle === "grid2") {
      return 0.25;
    }
    return 0;
  };

  const drawSquareHighlight = () => {
    const half = squareSize / 2;
    if (squareRadius >= half) {
      ctx.beginPath();
      ctx.arc(half, half, half, 0, 2 * Math.PI);
      ctx.closePath();
    } else {
      roundRect(
        ctx,
        squareMargin,
        squareMargin,
        squareSize - squareMargin * 2,
        squareSize - squareMargin * 2,
        squareRadius,
      );
    }
    ctx.fill();
  };

  const drawSquareNumber = (square, text, corner = "br") => {
    ctx.save();
    ctx.font = `${axisLabelFontSize}px ${options.font}`;

    const isTextLight = isAxisLabelTextLight(square);
    const insetPx = axisLabelFontSize * axisLabelInsetEm();

    ctx.fillStyle = isTextLight
      ? theme.colors.textLight
      : theme.colors.textDark;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    const cornerAnchor = axisLabelFontSize * 0.65;

    const x =
      (corner[1] === "r" ? squareSize - cornerAnchor : cornerAnchor) +
      (corner[1] === "r" ? -insetPx : insetPx);
    const y =
      (corner[0] === "b" ? squareSize - cornerAnchor : cornerAnchor) +
      (corner[0] === "b" ? -insetPx : insetPx);

    ctx.fillText(text, x, y);
    ctx.restore();
  };

  // Trace a piece's shape as the current path, around its square's center,
  // shrunk by `inset` on every side, with corners of `radius`
  const tracePiece = (
    piece,
    y,
    isImmovable,
    inset = 0,
    radius = pieceRadius,
  ) => {
    if (piece.isCapstone) {
      ctx.beginPath();
      ctx.arc(0, y, pieceSize / 2 - inset, 0, 2 * Math.PI);
    } else if (piece.isStanding) {
      ctx.save();
      ctx.translate(0, y);
      ctx.rotate(((piece.color === 1 ? -45 : 45) * Math.PI) / 180);
      insetRoundRect(
        Math.round(-wallSize / 2),
        Math.round(-pieceSize / 2),
        wallSize,
        pieceSize,
        radius,
        inset,
      );
      ctx.restore();
    } else if (isImmovable) {
      roundRect(
        ctx,
        Math.round(pieceSize / 2),
        Math.round(y + pieceSize / 2 - pieceSpacing),
        immovableSize,
        pieceSpacing,
        pieceRadius / 2,
      );
    } else {
      insetRoundRect(
        Math.round(-pieceSize / 2),
        Math.round(y - pieceSize / 2),
        pieceSize,
        pieceSize,
        radius,
        inset,
      );
    }
  };
  const insetRoundRect = (x, y, width, height, radius, inset) =>
    roundRect(
      ctx,
      x + inset,
      y + inset,
      width - inset * 2,
      height - inset * 2,
      Math.min(radius, (width - inset * 2) / 2, (height - inset * 2) / 2),
    );

  // The ring on each of the last ply's pieces
  const ring = getPieceRing(
    squareSize,
    theme.vars["piece-border-width"] > 0 ? strokeWidth : 0,
    pieceRadius,
    wallSize,
  );

  // Piece
  const drawPiece = (piece) => {
    ctx.save();

    const pieces = piece.square ? piece.square.pieces : null;
    const offset = squareSize / 2;
    ctx.translate(offset, offset);

    let y = 0;
    let isImmovable = false;
    const z = piece.z();

    if (piece.square) {
      // Played
      const stackOffset = getStackOffset(piece, board, pieceSpacing);
      if (!stackOffset) {
        ctx.restore();
        return;
      }
      ({ y, isImmovable } = stackOffset);
    } else {
      // Unplayed
      const isDBS = options.opening === "double black stack";
      const isSwapOpening = options.opening === "swap" || isDBS;
      let stackColor = piece.color;
      let stackIndex = piece.index;
      if (isSwapOpening && !piece.isCapstone) {
        if (piece.index === 0) {
          stackColor = piece.color === 1 ? 2 : 1;
        } else if (isDBS && piece.color === 2 && piece.index === 1) {
          stackColor = 1;
        }
        if (isDBS) {
          if (piece.color === 1 && stackColor === 1) {
            stackIndex = piece.index + 1;
          } else if (piece.color === 2 && stackColor === 2) {
            stackIndex = piece.index + 1;
          }
        }
      }
      const caps = board.pieceCounts[stackColor].cap;
      const total = board.pieceCounts[stackColor].total;
      // In DBS mode, own-color pieces are shifted by +1 in stackIndex,
      // so the maximum stackIndex reaches total (instead of total - 1).
      // Adding +1 to numerator and denominator rescales positions so that
      // the bottom piece sits at the baseline without overflow.
      const dbsExtra = isDBS ? 1 : 0;
      y = board.size - 1;
      if (piece.isCapstone) {
        y *= total - stackIndex - 1 + dbsExtra;
      } else {
        y *= total - stackIndex - caps - 1 + dbsExtra;
      }
      y *= -squareSize / (total - 1 + dbsExtra);
    }

    y = Math.round(y);

    const type = getPieceType(piece);
    // A ringed piece's border is the ring's colour, and its path takes the
    // ring's outer corners. A piece waiting in the reserve is ringed too, for
    // a placement not yet done.
    const isRinged = !isImmovable && hlPieces.includes(piece);
    const borderColor = isRinged
      ? theme.colors.primary
      : getPieceBorderColor(theme, piece.color, type);
    ctx.fillStyle = getPieceColor(theme, piece.color, type);
    const radius = isRinged
      ? ring[piece.isStanding ? "wall" : "piece"].pathRadius
      : pieceRadius;
    tracePiece(piece, y, isImmovable, 0, radius);

    // Fill
    ctx.save();
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetY = shadowOffset;
    ctx.shadowColor = theme.colors.umbra;
    ctx.fill();
    ctx.restore();

    // Stroke
    if (theme.vars["piece-border-width"] > 0) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    }

    // For walls, re-draw the shape for stroke since we restored context
    if (piece.isStanding && theme.vars["piece-border-width"] > 0) {
      tracePiece(piece, y, false, 0, radius);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    }

    // Ring, over the piece where its border is, with the fill inside it
    if (isRinged) {
      const colors = { primary: theme.colors.primary, fill: ctx.fillStyle };
      ring[piece.isStanding ? "wall" : "piece"].layers.forEach(
        ({ color, inset, radius }) => {
          tracePiece(piece, y, false, inset, radius);
          ctx.fillStyle = colors[color];
          ctx.fill();
        },
      );
    }

    // Stack Count (only on top piece)
    const isTopPiece = pieces && z === pieces.length - 1;
    if (options.stackCounts && isTopPiece && pieces.length > 1) {
      ctx.save();
      ctx.font = `${stackCountFontSize}px ${options.font}`;
      let textX = 0;
      let textY = y;
      if (!options.centerStackCounts) {
        const cornerAnchor = stackCountFontSize * 0.65;
        const insetPx = axisLabelFontSize * axisLabelInsetEm();
        textX = squareSize / 2 - cornerAnchor - insetPx;
        textY = squareSize / 2 - cornerAnchor - insetPx;
        const isTextLight = isAxisLabelTextLight(piece.square);
        ctx.fillStyle = isTextLight
          ? theme.colors.textLight
          : theme.colors.textDark;
      } else {
        ctx.fillStyle = isPieceDark(theme, piece.color, type)
          ? theme.colors.textLight
          : theme.colors.textDark;
      }
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillText(String(pieces.length), textX, textY);
      ctx.restore();
    }

    ctx.restore();
  };

  const drawSquare = (square) => {
    const isDark = theme.boardChecker && !square.isLight;
    ctx.save();
    ctx.translate(
      padding + axisSize + square.x * squareSize,
      padding + headerHeight + (board.size - square.y - 1) * squareSize,
    );

    if (!theme.boardStyle || theme.boardStyle === "blank") {
      ctx.fillStyle = theme.colors["board" + (isDark ? 2 : 1)];
      ctx.fillRect(0, 0, squareSize, squareSize);
    } else {
      ctx.fillStyle = theme.colors["board" + (isDark ? 1 : 2)];
      ctx.fillRect(0, 0, squareSize, squareSize);
      ctx.fillStyle = theme.colors["board" + (isDark ? 2 : 1)];
      drawSquareHighlight();
    }

    if (theme.rings) {
      let ring = square.ring;
      if (theme.fromCenter) {
        ring = Math.round(board.size / 2) - ring + 1;
      }
      if (ring <= theme.rings) {
        ctx.fillStyle = theme.colors["ring" + ring];
        ctx.globalAlpha = theme.vars["rings-opacity"];
        drawSquareHighlight();
        ctx.globalAlpha = 1;
      }
    }

    if (options.highlighter && square.coord in options.highlighter) {
      ctx.fillStyle = withAlpha(options.highlighter[square.coord], 0.75);
      drawSquareHighlight();
    } else if (options.hlSquares && hlSquares.includes(square.coord)) {
      const alphas = [0.4, 0.75];
      if (!options.plyIsDone) {
        alphas.reverse();
      }
      ctx.fillStyle = withAlpha(
        theme.colors.primary,
        hlSquares.length > 1 && square.coord === hlSquares[0]
          ? alphas[0]
          : alphas[1],
      );
      drawSquareHighlight();
    }

    if (options.showRoads && square.connected.length && !board.isGameEndFlats) {
      square.connected.forEach((side) => {
        const coords = sideCoords[side];
        ctx.fillStyle = withAlpha(
          theme.colors[`player${square.color}road`],
          square.roads[side] ? 0.8 : 0.2,
        );
        ctx.fillRect(coords[0], coords[1], roadSize, roadSize);
      });
      ctx.fillStyle = withAlpha(
        theme.colors[`player${square.color}road`],
        square.roads.length ? 0.8 : 0.2,
      );
      ctx.fillRect(
        (squareSize - roadSize) / 2,
        (squareSize - roadSize) / 2,
        roadSize,
        roadSize,
      );
    } else if (square.roads.length) {
      square.roads.forEach((side) => {
        const coords = sideCoords[side];
        ctx.fillStyle = withAlpha(
          theme.colors[`player${square.color}road`],
          0.8,
        );
        ctx.fillRect(coords[0], coords[1], roadSize, roadSize);
      });
      ctx.fillStyle = withAlpha(theme.colors[`player${square.color}road`], 0.8);
      ctx.fillRect(
        (squareSize - roadSize) / 2,
        (squareSize - roadSize) / 2,
        roadSize,
        roadSize,
      );
    }

    // Small Axis Labels
    if (options.axisLabels && options.axisLabelsSmall) {
      let col = xAxis[square.x];
      let row = yAxis[square.y];
      if (options.transform[0] % 2) {
        [col, row] = [row, col];
      }
      if (square.edges.W) {
        drawSquareNumber(square, row, "tl");
      }
      if (square.edges.S) {
        drawSquareNumber(square, col, "br");
      }
    }

    if (square.piece) {
      if (
        board.isGameEndFlats &&
        !options.hideFlatWinHighlights &&
        !square.piece.typeCode()
      ) {
        ctx.fillStyle = withAlpha(
          theme.colors[`player${square.color}road`],
          0.4,
        );
        drawSquareHighlight();
      }

      square.pieces.forEach(drawPiece);
    }

    ctx.restore();
  };

  return { drawSquare, drawPiece };
}

function applySwapOpeningPieces(pieces, board, options, color, type) {
  const isDBS = options.opening === "double black stack";
  const isSwapOpening = options.opening === "swap" || isDBS;
  if (type !== "flat" || !isSwapOpening) return;
  const played = board.pieces.played[color][type].length;
  if (color === 1) {
    if (!board.pieces.played[2][type].length) {
      pieces[0] = board.pieces.all[2][type][0];
      if (isDBS && board.pieces.all[2][type][1]) {
        pieces.splice(1, 0, board.pieces.all[2][type][1]);
      }
    } else if (isDBS && board.pieces.played[2][type].length < 2) {
      pieces[0] = board.pieces.all[2][type][1];
    } else if (!played) {
      pieces.shift();
    }
  } else {
    if (!board.pieces.played[1][type].length) {
      if (!board.pieces.played[2][type].length) {
        pieces[0] = board.pieces.all[1][type][0];
      } else {
        pieces.unshift(board.pieces.all[1][type][0]);
      }
    }
    if (isDBS) {
      const dbs = board.pieces.all[2][type][1];
      const dbsIdx = pieces.indexOf(dbs);
      if (dbsIdx >= 0) {
        pieces.splice(dbsIdx, 1);
      }
    }
  }
}

export function drawUnplayedPieces(
  ctx,
  options,
  board,
  theme,
  drawPiece,
  dims,
  hlPieces = [],
) {
  const {
    squareSize,
    pieceSize,
    pieceRadius,
    strokeWidth,
    shadowBlur,
    shadowOffset,
    padding,
    axisSize,
    headerHeight,
    boardSize,
    unplayedHeight,
  } = dims;

  // Panel beside the board, or below it
  const panel = getUnplayedPanelRect(options, dims);
  ctx.fillStyle = theme.colors.board3;
  roundRect(ctx, panel.x, panel.y, panel.width, panel.height, panel.corners);
  ctx.fill();

  drawEvaluationBarCanvas(ctx, options, theme, dims);

  if (options.verticalLayout) {
    const isDBS = options.opening === "double black stack";
    const dbsExtra = isDBS ? 1 : 0;
    const panelCenterY = Math.round(panel.y + unplayedHeight / 2);
    const boardLeftX = padding + axisSize;
    const scale = board.size / 2 - 1 + 0.125;
    // Under the Full vertical layout style, each player's pieces in a line
    // of their own across the panel
    const full = isFullLayout(options);

    // Collect all pieces in draw order (outermost first = behind, innermost last = front)
    const allPiecesToDraw = [];
    [1, 2].forEach((color) => {
      const totalColor = board.pieceCounts[color].total;
      const capsColor = board.pieceCounts[color].cap;
      ["flat", "cap"].forEach((type) => {
        const total = board.pieceCounts[color][type];
        const played = board.pieces.played[color][type].length;
        const remaining = total - played;
        const pieces = board.pieces.all[color][type].slice(total - remaining);
        applySwapOpeningPieces(pieces, board, options, color, type);

        pieces.forEach((piece) => {
          if (!piece) return;
          const isDBS2 = options.opening === "double black stack";
          const isSwapOpening = options.opening === "swap" || isDBS2;
          let stackColor = piece.color;
          let stackIndex = piece.index;
          if (isSwapOpening && !piece.isCapstone) {
            if (piece.index === 0) stackColor = piece.color === 1 ? 2 : 1;
            else if (isDBS2 && piece.color === 2 && piece.index === 1)
              stackColor = 1;
            if (isDBS2) {
              if (piece.color === 1 && stackColor === 1)
                stackIndex = piece.index + 1;
              else if (piece.color === 2 && stackColor === 2)
                stackIndex = piece.index + 1;
            }
          }
          const totalSC = board.pieceCounts[stackColor].total;
          const capsSC = board.pieceCounts[stackColor].cap;
          const dbsX = isDBS2 ? 1 : 0;
          const denom = Math.max(1, totalSC - 1 + dbsX);
          let ratio;
          if (piece.isCapstone) {
            ratio = (totalSC - stackIndex - 1 + dbsX) / denom;
          } else {
            ratio = (totalSC - stackIndex - capsSC - 1 + dbsX) / denom;
          }
          ratio = Math.max(0, Math.min(1, ratio));
          const xBase = scale * ratio;
          let xInSquares;
          if (stackColor === 1) {
            xInSquares = scale - xBase;
          } else {
            xInSquares = board.size / 2 - 0.125 + xBase;
          }
          let xPixel = Math.round(
            boardLeftX + xInSquares * squareSize + squareSize / 2,
          );
          let yPixel = panelCenterY;
          if (full) {
            const place = getFullReservePlace(ratio, stackColor, board.size);
            xPixel = Math.round(boardLeftX + place.x * squareSize);
            yPixel = Math.round(panel.y + place.y * squareSize);
          }
          allPiecesToDraw.push({ piece, xPixel, yPixel, ratio, stackColor });
        });
      });
    });

    // Sort ascending so innermost (ratio=0) are drawn first (behind) and cap/outermost (ratio=1) last (on top)
    // (under Full, player 1's line first, behind player 2's)
    allPiecesToDraw.sort((a, b) =>
      full && a.stackColor !== b.stackColor
        ? a.stackColor - b.stackColor
        : a.ratio - b.ratio,
    );

    // The ring on the pieces a placement not yet done will take
    const ring = getPieceRing(
      squareSize,
      theme.vars["piece-border-width"] > 0 ? strokeWidth : 0,
      pieceRadius,
      dims.wallSize,
    ).piece;

    allPiecesToDraw.forEach(({ piece, xPixel, yPixel }) => {
      ctx.save();
      ctx.translate(xPixel, yPixel);
      const type = getPieceType(piece);
      const isRinged = hlPieces.includes(piece);
      // The piece's shape, shrunk by `inset` on every side
      const trace = (inset, radius) => {
        ctx.beginPath();
        if (piece.isCapstone) {
          ctx.arc(0, 0, pieceSize / 2 - inset, 0, 2 * Math.PI);
        } else {
          roundRect(
            ctx,
            -pieceSize / 2 + inset,
            -pieceSize / 2 + inset,
            pieceSize - inset * 2,
            pieceSize - inset * 2,
            Math.min(radius, pieceSize / 2 - inset),
          );
        }
      };
      ctx.fillStyle = getPieceColor(theme, piece.color, type);
      trace(0, isRinged ? ring.pathRadius : pieceRadius);
      ctx.save();
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetY = shadowOffset;
      ctx.shadowColor = theme.colors.umbra;
      ctx.fill();
      ctx.restore();
      if (theme.vars["piece-border-width"] > 0) {
        ctx.strokeStyle = isRinged
          ? theme.colors.primary
          : getPieceBorderColor(theme, piece.color, type);
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
      }
      // Ring, over the piece where its border is, with the fill inside it
      if (isRinged) {
        const colors = { primary: theme.colors.primary, fill: ctx.fillStyle };
        ring.layers.forEach(({ color, inset, radius }) => {
          trace(inset, radius);
          ctx.fillStyle = colors[color];
          ctx.fill();
        });
      }
      ctx.restore();
    });
    return;
  }

  // Horizontal layout (original)
  [1, 2].forEach((color) => {
    ctx.save();
    ctx.translate(
      padding + axisSize + boardSize + (color === 2) * squareSize * 0.75,
      padding + headerHeight + boardSize - squareSize,
    );
    ["flat", "cap"].forEach((type) => {
      const total = board.pieceCounts[color][type];
      const played = board.pieces.played[color][type].length;
      const remaining = total - played;
      const pieces = board.pieces.all[color][type].slice(total - remaining);
      applySwapOpeningPieces(pieces, board, options, color, type);
      pieces.reverse().forEach(drawPiece);
    });
    ctx.restore();
  });
}
