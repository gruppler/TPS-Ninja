const { createCanvas } = require("canvas");
const {
  computeArrowGeometry,
  groupOverlappingArrows,
  prepareDrawnArrows,
} = require("./drawAnalysis");
const { annotationBorderColor, splitAlpha } = require("./colors");

// Drawn arrows (options.arrows): the suggestion arrows' shape and lanes, in
// each arrow's own color with a darker or lighter outline, at full width and
// without pickup or drop-count markers, all at options.arrowOpacity
function drawArrows(
  ctx,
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

  // Each arrow is drawn at full opacity on a canvas of its own, then laid on
  // the board at the arrows' opacity, so its parts don't show through each
  // other
  const { width, height } = ctx.canvas;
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

    const offscreen = createCanvas(width, height);
    const octx = offscreen.getContext("2d");
    octx.lineCap = "round";
    octx.lineJoin = "round";

    if (borderWidth > 0) {
      octx.strokeStyle = border;
      octx.lineWidth = lineWidth + borderWidth * 2;
      octx.beginPath();
      octx.moveTo(x1, y1);
      octx.lineTo(baseX, baseY);
      octx.stroke();
    }

    octx.fillStyle = fill;
    octx.beginPath();
    octx.moveTo(finalTipX, finalTipY);
    octx.lineTo(lx, ly);
    octx.lineTo(rx, ry);
    octx.closePath();
    octx.fill();
    if (borderWidth > 0) {
      octx.strokeStyle = border;
      octx.lineWidth = borderWidth;
      octx.stroke();
    }

    octx.strokeStyle = fill;
    octx.lineWidth = lineWidth;
    octx.beginPath();
    octx.moveTo(x1, y1);
    octx.lineTo(baseX, baseY);
    octx.stroke();

    ctx.save();
    ctx.globalAlpha = opacity * alpha;
    ctx.drawImage(offscreen, 0, 0);
    ctx.restore();
  });
}

exports.drawArrows = drawArrows;
