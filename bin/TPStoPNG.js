#!/usr/bin/env node

import { TPStoPNG } from "../src/index.js";

const options = process.argv.slice(process.argv[0] === "TPStoPNG" ? 1 : 2);
if (!options.length) {
  console.log(
    "Usage: TPStoPNG <TPS|board size> [OPTION=VALUE ...]\n" +
      "TPS to PNG - Tak Positional System to Portable Network Graphics\n\n" +
      "Options:\n" +
      "  theme           [ID|JSON] Theme\n" +
      "  imageSize       [xs|sm|md|lg|xl] Image size\n" +
      "  imageWidth      [number] Maximum image width in pixels (overrides imageSize)\n" +
      "  imageHeight     [number] Maximum image height in pixels (overrides imageSize)\n" +
      "  textSize        [xs|sm|md|lg|xl] Text size\n" +
      "  bgAlpha         [0, 1] Background opacity\n" +
      "  hlSquares       [true|false] Highlight last ply's squares\n" +
      "  hlPieces        [true|false] Outline last ply's pieces, instead of its squares unless hlSquares is true\n" +
      "  axisLabels      [true|false] Show board coordinate labels\n" +
      "  axisLabelsSmall [true|false] Show board coordinate labels inside the board\n" +
      "  turnIndicator   [true|false] Show turn indicator and player names\n" +
      "  hideTurnIndicator [true|false] Hide the turn indicator, keeping the rest of the header\n" +
      "  hideFlatWinHighlights [true|false] Hide the highlighted squares of a flat win\n" +
      "  flatCounts      [true|false] Show flat counts\n" +
      "  stackCounts     [true|false] Show stack counts\n" +
      "  centerStackCounts [true|false] Show stack counts in piece center instead of corner\n" +
      "                  Forced true when axisLabels and axisLabelsSmall are both true\n" +
      "  moveNumber      [true|false|<number>] Show current move number\n" +
      "  komi            [half-integer] Bonus points awarded to Player 2\n" +
      "  opening         [swap|no-swap] Opening variations\n" +
      "  showRoads       [true|false] Show partial roads\n" +
      "  unplayedPieces  [true|false] Show unplayed pieces\n" +
      "  padding         [true|false] Pad the image\n" +
      "  suggestions     [JSON] Array of analysis suggestions to overlay\n\n" +
      "  name            Filename of exported PNG, defaults to 'takboard.png'\n" +
      "  player1         Name of Player 1\n" +
      "  player2         Name of Player 2\n" +
      "  hl              PTN of a ply whose affected squares will be highlighted\n" +
      "  ply             PTN of a ply to be executed\n" +
      "  plies           Space- or comma-separated string of plies to be executed\n" +
      "  caps            Override number of cap stones for both players\n" +
      "  flats           Override number of flat stones for both players\n" +
      "  caps1           Override number of cap stones for Player 1\n" +
      "  flats1          Override number of flat stones for Player 1\n" +
      "  caps2           Override number of cap stones for Player 2\n" +
      "  flats2          Override number of flat stones for Player 2\n"
  );
} else {
  try {
    TPStoPNG(options);
  } catch (error) {
    console.error(error);
  }
}
