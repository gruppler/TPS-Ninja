import isArray from "lodash-es/isArray.js";
import isBoolean from "lodash-es/isBoolean.js";
import isNumber from "lodash-es/isNumber.js";
import isString from "lodash-es/isString.js";

export const defaults = {
  delay: 1000,
  imageSize: "md",
  imageWidth: null,
  imageHeight: null,
  textSize: "md",
  axisLabels: true,
  axisLabelsSmall: false,
  centerStackCounts: false,
  turnIndicator: true,
  hideTurnIndicator: false,
  hideFlatWinHighlights: false,
  flatCounts: true,
  stackCounts: true,
  komi: 0,
  moveNumber: true,
  evalText: true,
  opening: "swap",
  ply: "",
  tps: "",
  plies: [],
  showRoads: true,
  unplayedPieces: true,
  padding: true,
  bgAlpha: 1,
  transparent: false,
  hlSquares: true,
  hlPieces: false,
  highlighter: null,
  arrows: null,
  arrowOpacity: 75,
  transform: [0, 0],
  plyIsDone: true,
  font: "sans",
  suggestions: null,
  boardEvalBar: false,
  evaluation: null,
  wdl: null,
  wins1: null,
  draws: null,
  wins2: null,
  delayAnalysis: false,
  verticalLayout: false,
  // How the vertical layout is laid out (only with verticalLayout): as
  // PTN Ninja's Vertical Layout Style names it, "compact" or "full"
  verticalLayoutStyle: "compact",
};

export const verticalLayoutStyles = ["compact", "full"];

// Drawn arrows: [{ from, to, color }], or the same as JSON. Squares are
// coordinates of the untransformed board, so a transform turns the arrows
// with it. Anything that isn't an arrow is dropped.
function parseArrows(arrows) {
  if (isString(arrows)) {
    try {
      arrows = JSON.parse(arrows);
    } catch (err) {
      throw new Error("Invalid arrows");
    }
  }
  if (!isArray(arrows)) {
    return null;
  }
  const coord = /^[a-h][1-8]$/;
  arrows = arrows.filter(
    (arrow) =>
      arrow &&
      isString(arrow.from) &&
      isString(arrow.to) &&
      coord.test(arrow.from) &&
      coord.test(arrow.to) &&
      arrow.from !== arrow.to &&
      (!arrow.color || isString(arrow.color)),
  );
  return arrows.length ? arrows : null;
}

export function sanitizeOptions(options) {
  if (
    options.delayAnalysisByFrame !== undefined &&
    options.delayAnalysis === undefined
  ) {
    options.delayAnalysis = options.delayAnalysisByFrame;
  }

  // Whether the caller asked for the squares themselves (see below)
  const hlSquaresGiven =
    options.hasOwnProperty("hlSquares") && options.hlSquares !== undefined;

  for (const key in defaults) {
    if (options.hasOwnProperty(key)) {
      if (key === "highlighter" && isString(options[key])) {
        try {
          options[key] = JSON.parse(options[key]);
        } catch (err) {
          console.log(err);
          throw new Error("Invalid highlighter");
        }
      } else if (key === "arrows") {
        options[key] = parseArrows(options[key]);
      } else if (key === "arrowOpacity") {
        const opacity = Number(options[key]);
        options[key] = isNaN(opacity)
          ? defaults[key]
          : Math.max(0, Math.min(100, opacity));
      } else if (key === "moveNumber" && !isBoolean(options[key])) {
        const number = parseInt(options[key], 10);
        if (isNaN(number)) {
          options[key] = options[key] !== "false";
        } else {
          options[key] = number;
        }
      } else if (key === "transform") {
        if (isString(options[key])) {
          try {
            options[key] = eval(options[key]);
          } catch (error) {
            options[key] = defaults[key];
          }
        }
        if (isArray(options[key])) {
          options[key] = options[key].slice(0, 2).map((n) => parseInt(n, 10));
          if (options[key].some((n) => isNaN(n))) {
            options[key] = defaults[key];
          }
        } else {
          options[key] = defaults[key];
        }
      } else if (key === "suggestions") {
        if (isString(options[key])) {
          try {
            options[key] = JSON.parse(options[key]);
          } catch (err) {
            options[key] = null;
          }
        }
      } else if (key === "wdl") {
        if (isString(options[key])) {
          try {
            options[key] = JSON.parse(options[key]);
          } catch (err) {
            options[key] = null;
          }
        }
      } else if (key === "evaluation") {
        if (
          options[key] === null ||
          options[key] === undefined ||
          options[key] === ""
        ) {
          options[key] = null;
        } else {
          const evaluation = Number(options[key]);
          options[key] = isNaN(evaluation)
            ? null
            : Math.max(-100, Math.min(100, evaluation));
        }
      } else if (["wins1", "draws", "wins2"].includes(key)) {
        if (
          options[key] === null ||
          options[key] === undefined ||
          options[key] === ""
        ) {
          options[key] = null;
        } else {
          const value = Number(options[key]);
          options[key] = isNaN(value) ? null : Math.max(0, value);
        }
      } else if (key === "verticalLayoutStyle") {
        const style = String(options[key]).toLowerCase();
        options[key] = verticalLayoutStyles.includes(style)
          ? style
          : defaults[key];
      } else if (key === "plies") {
        if (isString(options[key])) {
          options[key] = options[key].split(/[\s,]+/);
        }
      } else if (isBoolean(defaults[key])) {
        options[key] = options[key] !== false && options[key] !== "false";
      } else if (isNumber(defaults[key])) {
        options[key] = Number(options[key]);
      }
    } else {
      options[key] = defaults[key];
    }
  }
  if (options.size) {
    options.size = Number(options.size);
  }
  if (options.imageWidth !== null && options.imageWidth !== undefined) {
    options.imageWidth = Number(options.imageWidth);
    if (isNaN(options.imageWidth) || options.imageWidth <= 0) {
      options.imageWidth = null;
    }
  }
  if (options.imageHeight !== null && options.imageHeight !== undefined) {
    options.imageHeight = Number(options.imageHeight);
    if (isNaN(options.imageHeight) || options.imageHeight <= 0) {
      options.imageHeight = null;
    }
  }
  if (isString(options.tps) && options.tps && options.tps.length === 1) {
    options.tps = Number(options.tps);
  }
  if (options.axisLabels && options.axisLabelsSmall) {
    options.centerStackCounts = true;
  }
  // hlPieces alone shows the last ply by its pieces instead of its squares;
  // with hlSquares given as well, each is shown as it says
  if (options.hlPieces && !hlSquaresGiven) {
    options.hlSquares = false;
  }
  return options;
}
