function hexToRgb(hex) {
  if (typeof hex !== "string") {
    throw new TypeError("Expected a string");
  }

  hex = hex.replace(/^#/, "");

  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  } else if (hex.length === 4) {
    hex =
      hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }

  var num = parseInt(hex, 16);

  return hex.length > 6
    ? {
        r: (num >> 24) & 255,
        g: (num >> 16) & 255,
        b: (num >> 8) & 255,
        a: Math.round((num & 255) / 2.55),
      }
    : { r: num >> 16, g: (num >> 8) & 255, b: num & 255 };
}

function luminosity(color) {
  var rgb = typeof color === "string" ? hexToRgb(color) : color;
  var r = rgb.r / 255;
  var g = rgb.g / 255;
  var b = rgb.b / 255;
  var R = r <= 0.03928 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4);
  var G = g <= 0.03928 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4);
  var B = b <= 0.03928 ? b / 12.92 : Math.pow((b + 0.055) / 1.055, 2.4);
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
}

function isDark(color) {
  return luminosity(color) <= 0.4;
}

function parseHexRgba(hex) {
  if (typeof hex !== "string") return hex;
  hex = hex.replace(/^#/, "");
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  } else if (hex.length === 4) {
    hex =
      hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
  }
  var num = parseInt(hex, 16);
  if (hex.length > 6) {
    return {
      r: (num >> 24) & 255,
      g: (num >> 16) & 255,
      b: (num >> 8) & 255,
      a: (num & 255) / 255,
    };
  }
  return { r: num >> 16, g: (num >> 8) & 255, b: num & 255, a: 1 };
}

function compositeColors(bgHex, fgHex, fgOpacity) {
  var bg = parseHexRgba(bgHex);
  var fg = parseHexRgba(fgHex);
  var a = fg.a * (fgOpacity !== undefined ? fgOpacity : 1);
  var r = Math.round(fg.r * a + bg.r * (1 - a));
  var g = Math.round(fg.g * a + bg.g * (1 - a));
  var b = Math.round(fg.b * a + bg.b * (1 - a));
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// Blends a color toward white (positive percent) or black (negative), as
// Quasar's colors.lighten does in PTN Ninja
function lighten(color, percent) {
  const { r, g, b } = hexToRgb(color);
  const t = percent < 0 ? 0 : 255;
  const p = Math.abs(percent) / 100;
  const blend = (c) => Math.round((t - c) * p) + c;
  return (
    "#" +
    (0x1000000 + blend(r) * 0x10000 + blend(g) * 0x100 + blend(b))
      .toString(16)
      .slice(1)
  );
}

// A hex color's own opacity, from 0 to 1, and the color without it
function splitAlpha(color) {
  const { r, g, b, a } = parseHexRgba(color);
  return {
    color:
      "#" + (0x1000000 + r * 0x10000 + g * 0x100 + b).toString(16).slice(1),
    alpha: a,
  };
}

// The outline of a drawn arrow in the given color, as PTN Ninja draws it on
// the board: lighter around a very dark color, darker around any other
function annotationBorderColor(color) {
  try {
    const l = luminosity(color);
    return lighten(color, l <= 0.06 ? 35 : l <= 0.4 ? -50 : -35);
  } catch (error) {
    return "#000000";
  }
}

exports.hexToRgb = hexToRgb;
exports.luminosity = luminosity;
exports.isDark = isDark;
exports.parseHexRgba = parseHexRgba;
exports.compositeColors = compositeColors;
exports.lighten = lighten;
exports.annotationBorderColor = annotationBorderColor;
exports.splitAlpha = splitAlpha;
