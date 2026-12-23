const { coordToCanvas } = require("./drawUtils");
const {
  computeArrowDrops,
  computeArrowGeometry,
  getPlacementOutline,
  getPlayerFlatOpaqueColor,
  getStrengthScale,
  getGroupOffsets,
  groupOverlappingArrows,
  groupPlacementsByCoord,
  prepareAnalysisData,
} = require("./drawAnalysis");
const { getPieceBorderColor, getPieceColor } = require("./themes");

function drawAnalysisSvg(
  svg,
  options,
  board,
  theme,
  { squareSize, pieceSize, pieceRadius, strokeWidth, padding, axisSize, headerHeight }
) {
  const prepared = prepareAnalysisData(options, board, {
    squareSize,
    padding,
    axisSize,
    headerHeight,
  });
  if (!prepared) return;

  const { size, layoutParams, placements, arrows, getStackHeight, getStackInfo, getStackColors } = prepared;

  const ghostStrokeWidth = Math.round(
    theme.vars["piece-border-width"] * squareSize * 0.013 * 0.5
  );

  // Group placements by target square
  const placementGroups = groupPlacementsByCoord(placements);

  for (const coord in placementGroups) {
    const group = placementGroups[coord];
    const center = coordToCanvas(coord, layoutParams);
    const offsets = getGroupOffsets(group.length, squareSize);
    const scale = 0.75;
    const ghostStrokeScaled = Math.round(ghostStrokeWidth * scale);
    const outline = getPlacementOutline(squareSize, ghostStrokeScaled);
    const outlineStyle = {
      fill: "none",
      stroke: theme.colors.primary,
      strokeWidth: outline.width,
    };
    const hasBorder = ghostStrokeScaled > 0;

    group.forEach((p, i) => {
      const cx = center.x + offsets[i].dx;
      const cy = center.y + offsets[i].dy;
      const strengthScale =
        p.scale === null || p.scale === undefined
          ? getStrengthScale(p.strength)
          : p.scale;
      const visualScale = scale * strengthScale;

      const plyColor =
        board.linenum === 1 && options.opening === "swap"
          ? board.player === 1
            ? 2
            : 1
          : board.player;

      const borderColor = getPieceBorderColor(theme, plyColor, "flat");

      if (p.move.ply.specialPiece === "C") {
        const r = Math.round(squareSize * 0.17 * visualScale);
        svg.circle(cx, cy, r, {
          fill: getPieceColor(theme, plyColor, "cap"),
          stroke: hasBorder
            ? getPieceBorderColor(theme, plyColor, "cap")
            : undefined,
          strokeWidth: hasBorder ? ghostStrokeScaled : undefined,
          opacity: p.strength,
        });
        svg.circle(cx, cy, r + outline.offset, {
          ...outlineStyle,
          opacity: p.strength,
        });
      } else if (p.move.ply.specialPiece === "S") {
        const w = Math.round(squareSize * 0.1 * visualScale);
        const h = Math.round(squareSize * 0.35 * visualScale);
        const wallRx = Math.round(w * 0.15);
        const angle = plyColor === 1 ? -45 : 45;
        svg.openGroup({
          transform: `translate(${cx},${cy}) rotate(${angle})`,
          opacity: p.strength,
        });
        svg.path(
          svg.roundRectPath(Math.round(-w / 2), Math.round(-h / 2), w, h, wallRx),
          {
            fill: getPieceColor(theme, plyColor, "wall"),
            stroke: hasBorder
              ? getPieceBorderColor(theme, plyColor, "wall")
              : undefined,
            strokeWidth: hasBorder ? ghostStrokeScaled : undefined,
          }
        );
        svg.path(
          svg.roundRectPath(
            Math.round(-w / 2) - outline.offset,
            Math.round(-h / 2) - outline.offset,
            w + outline.offset * 2,
            h + outline.offset * 2,
            wallRx + outline.offset
          ),
          outlineStyle
        );
        svg.closeGroup();
      } else {
        const sz = Math.round(squareSize * 0.35 * visualScale);
        const flatRx = Math.round(sz * 0.12);
        svg.path(
          svg.roundRectPath(Math.round(cx - sz / 2), Math.round(cy - sz / 2), sz, sz, flatRx),
          {
            fill: getPlayerFlatOpaqueColor(theme, plyColor),
            stroke: hasBorder ? borderColor : undefined,
            strokeWidth: hasBorder ? ghostStrokeScaled : undefined,
            opacity: p.strength,
          }
        );
        svg.path(
          svg.roundRectPath(
            Math.round(cx - sz / 2) - outline.offset,
            Math.round(cy - sz / 2) - outline.offset,
            sz + outline.offset * 2,
            sz + outline.offset * 2,
            flatRx + outline.offset
          ),
          { ...outlineStyle, opacity: p.strength }
        );
      }
    });
  }

  // Group overlapping arrows
  const arrowGroupMap = groupOverlappingArrows(arrows);

  // Draw movement arrows
  arrows.forEach(({ move, strength, scale }) => {
    const geometry = computeArrowGeometry(
      move,
      arrowGroupMap,
      layoutParams,
      squareSize,
      getStackInfo,
      size
    );
    if (!geometry) return;

    const {
      ply,
      x1,
      y1,
      baseX,
      baseY,
      finalTipX,
      finalTipY,
      lx,
      ly,
      rx,
      ry,
      lineWidth,
    } = geometry;
    const plyColor = board.player;

    const arrowColor = getPlayerFlatOpaqueColor(theme, plyColor);
    const borderColor = getPieceBorderColor(theme, plyColor, "flat");
    // A count's colour on a player's flat: a drop's player, else the mover's
    const getTextColor = (color) =>
      theme[`player${color || plyColor}FlatDark`]
        ? theme.colors.textLight
        : theme.colors.textDark;
    // A drop's disc, as its player's flat
    const drawDropDisc = (drop, dropR) => {
      const color = drop.color || plyColor;
      svg.circle(drop.x, drop.y, dropR, {
        fill: getPlayerFlatOpaqueColor(theme, color),
        stroke: hasArrowBorder
          ? getPieceBorderColor(theme, color, "flat")
          : undefined,
        strokeWidth: hasArrowBorder ? borderWidth : undefined,
      });
    };
    const strokeScale =
      scale === null || scale === undefined ? getStrengthScale(strength) : scale;
    const coreLineWidth = lineWidth * strokeScale;
    const borderWidth = ghostStrokeWidth;
    const borderLineWidth = coreLineWidth + borderWidth * 2;
    const hasArrowBorder = borderWidth > 0;

    const textItems = [];

    // Wrap entire arrow in a group with opacity
    svg.openGroup({ opacity: strength });

    // Border line (under all arrow shapes)
    if (hasArrowBorder) {
      svg.line(x1, y1, baseX, baseY, {
        stroke: borderColor,
        strokeWidth: borderLineWidth,
        lineCap: "round",
      });
    }

    const drops = computeArrowDrops(
      geometry,
      layoutParams,
      squareSize,
      getStackHeight,
      getStackColors
    );

    // The pickup triangle under the arrowhead, which covers its tip where a
    // short arrow's reaches that far
    if (drops) {
      const { pickupTriangle } = drops;
      svg.polygon(
        [
          [pickupTriangle.tipX, pickupTriangle.tipY],
          [pickupTriangle.lx, pickupTriangle.ly],
          [pickupTriangle.rx, pickupTriangle.ry],
        ],
        {
          fill: arrowColor,
          stroke: hasArrowBorder ? borderColor : undefined,
          strokeWidth: hasArrowBorder ? borderWidth : undefined,
        }
      );
    }

    // Arrowhead and markers
    svg.polygon(
      [[finalTipX, finalTipY], [lx, ly], [rx, ry]],
      {
        fill: arrowColor,
        stroke: hasArrowBorder ? borderColor : undefined,
        strokeWidth: hasArrowBorder ? borderWidth : undefined,
      }
    );

    if (drops) {
      const {
        dropFontSize,
        pickupLabel,
        intermediateDrops,
        finalDropLabel,
      } = drops;

      if (pickupLabel) {
        textItems.push({
          x: pickupLabel.x,
          y: pickupLabel.y,
          text: pickupLabel.text,
          size: dropFontSize,
        });
      }

      intermediateDrops.forEach((drop) => {
        textItems.push({
          x: drop.x,
          y: drop.y,
          text: drop.text,
          size: dropFontSize,
          color: drop.color,
        });
      });

      if (finalDropLabel) {
        textItems.push({
          x: finalDropLabel.x,
          y: finalDropLabel.y,
          text: finalDropLabel.text,
          size: dropFontSize,
          color: finalDropLabel.color,
        });
      }
    }

    // Core line on top of arrow shapes to cover marker/head borders (a line
    // with no length, on a short arrow, is the dot its round ends make, which
    // clears the arrowhead's border from behind the count)
    if (x1 === baseX && y1 === baseY) {
      svg.circle(baseX, baseY, coreLineWidth / 2, { fill: arrowColor });
    } else {
      svg.line(x1, y1, baseX, baseY, {
        stroke: arrowColor,
        strokeWidth: coreLineWidth,
        lineCap: "round",
      });
    }

    // The drops' discs over the line, which would otherwise cross them:
    // each keeps its whole border, and its own colour where that's the
    // other player's
    if (drops) {
      drops.intermediateDrops.forEach((drop) =>
        drawDropDisc(drop, drops.dropR)
      );
    }

    textItems.forEach((item) => {
      svg.text(item.x, item.y, item.text, {
        fill: getTextColor(item.color),
        fontSize: item.size,
        fontFamily: options.font,
        textAnchor: "middle",
        dy: "0.35em",
      });
    });

    svg.closeGroup();
  });
}

exports.drawAnalysisSvg = drawAnalysisSvg;
