const {
  computeArrowGeometry,
  groupOverlappingArrows,
  prepareDrawnArrows,
} = require("./drawAnalysis");
const { annotationBorderColor, splitAlpha } = require("./colors");

// Drawn arrows (options.arrows), as drawArrows in drawArrowsPNG.js draws them
function drawArrowsSvg(
  svg,
  options,
  board,
  theme,
  { squareSize, padding, axisSize, headerHeight },
) {
  const prepared = prepareDrawnArrows(options, board, {
    squareSize,
    padding,
    axisSize,
    headerHeight,
  });
  if (!prepared) return;

  const { size, layoutParams, arrows, getStackInfo } = prepared;
  const arrowGroupMap = groupOverlappingArrows(arrows);
  const borderWidth = Math.round(
    theme.vars["piece-border-width"] * squareSize * 0.013 * 0.5,
  );
  const opacity =
    (options.arrowOpacity == null ? 75 : options.arrowOpacity) / 100;

  arrows.forEach(({ move, color }) => {
    const geometry = computeArrowGeometry(
      move,
      arrowGroupMap,
      layoutParams,
      squareSize,
      getStackInfo,
      size,
    );
    if (!geometry) return;

    const {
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
    // A see-through color fades the whole arrow, drawn in it opaque: its
    // outline lies under its shaft, and would show through it
    const { color: fill, alpha } = splitAlpha(color || theme.colors.primary);
    const border = annotationBorderColor(fill);

    svg.openGroup({ opacity: opacity * alpha });
    if (borderWidth > 0) {
      svg.line(x1, y1, baseX, baseY, {
        stroke: border,
        strokeWidth: lineWidth + borderWidth * 2,
        lineCap: "round",
      });
    }
    svg.polygon(
      [
        [finalTipX, finalTipY],
        [lx, ly],
        [rx, ry],
      ],
      {
        fill,
        stroke: borderWidth > 0 ? border : undefined,
        strokeWidth: borderWidth > 0 ? borderWidth : undefined,
      },
    );
    svg.line(x1, y1, baseX, baseY, {
      stroke: fill,
      strokeWidth: lineWidth,
      lineCap: "round",
    });
    svg.closeGroup();
  });
}

exports.drawArrowsSvg = drawArrowsSvg;
