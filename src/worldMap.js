// Stage-select world map.
//
// Coastlines come from Natural Earth data (see worldMapLand.js). City
// markers use real longitude/latitude projected with Mercator
// (centre 0°, 30°N, scale 158) into a 1000 x 560 viewBox. The map is
// displayed much larger than the viewport and panned, so neighbouring
// European cities stay apart; a few pins also carry a small screen-space
// offset, with a dot left on the exact city position.

export { WORLD_MAP_LANDMASSES } from './worldMapLand.js';

export const WORLD_MAP_WIDTH = 1000;
export const WORLD_MAP_HEIGHT = 560;

// Display widths (px) for the zoom steps. The default is deliberately
// close: at 2600px wide, Europe fills the viewport instead of shrinking
// into a corner of a whole-world thumbnail.
export const WORLD_MAP_ZOOM_WIDTHS = [1100, 1700, 2600, 3800];
export const WORLD_MAP_DEFAULT_ZOOM = 2;

export const STAGE_MAP_START = { city: 'London', x: 499.6, y: 175.5 };

// One marker per stage, placed at that stage's destination city.
// offsetX/offsetY nudge the pin in screen pixels where cities are close.
export const STAGE_MAP_POINTS = [
  { levelId: 1, city: 'Paris', x: 506.5, y: 187, offsetX: 16, offsetY: 14 },
  { levelId: 2, city: 'Rome', x: 534.5, y: 214.3, offsetX: 10, offsetY: 12 },
  { levelId: 3, city: 'Athens', x: 565.4, y: 228.4 },
  { levelId: 4, city: 'Cairo', x: 586.1, y: 254.9 },
  { levelId: 5, city: 'Baghdad', x: 622.3, y: 244.3 },
  { levelId: 6, city: 'Bombay', x: 701, y: 288.2 },
  { levelId: 7, city: 'Calcutta', x: 743.7, y: 277.9 },
  { levelId: 8, city: 'Bangkok', x: 777.1, y: 303.5 },
  { levelId: 9, city: 'Singapore', x: 786.3, y: 338.1 },
  { levelId: 10, city: 'Manila', x: 833.6, y: 301.1 },
  { levelId: 11, city: 'Tokyo', x: 885.1, y: 236.4 },
  { levelId: 12, city: 'Midway Islands', x: 10.9, y: 260.7, wrapsMap: true },
  { levelId: 13, city: 'Honolulu', x: 64.7, y: 281.6 },
  { levelId: 14, city: 'San Francisco', x: 162.4, y: 229.1 },
  { levelId: 15, city: 'New York', x: 295.9, y: 218.7 },
  { levelId: 16, city: 'Newfoundland', x: 354.6, y: 192.3 },
  { levelId: 17, city: 'Greenland', x: 357.4, y: 109 },
  { levelId: 18, city: 'Reykjavik', x: 439.5, y: 109.3 },
  { levelId: 19, city: 'Dublin', x: 482.7, y: 167.2, offsetX: -16, offsetY: -8 },
  { levelId: 20, city: 'London', x: 499.6, y: 175.5, offsetX: -6, offsetY: -20 }
];

// Graticule lines every 20°, in viewBox coordinates.
export const WORLD_MAP_LON_LINES = [
  3.6, 58.8, 113.9, 169.1, 224.2, 279.4, 334.5, 389.7, 444.8, 500, 555.2,
  610.3, 665.5, 720.6, 775.8, 830.9, 886.1, 941.2, 996.4
];
export const WORLD_MAP_LAT_LINES = [549.9, 462.3, 398.1, 341.8, 285.5, 221.3, 133.7];

export const WORLD_MAP_LABELS = [
  { text: 'NORTH AMERICA', x: 205, y: 168, kind: 'land' },
  { text: 'SOUTH AMERICA', x: 292, y: 392, kind: 'land' },
  { text: 'AFRICA', x: 540, y: 322, kind: 'land' },
  { text: 'EUROPE', x: 548, y: 162, kind: 'land' },
  { text: 'ASIA', x: 730, y: 178, kind: 'land' },
  { text: 'AUSTRALIA', x: 858, y: 410, kind: 'land' },
  { text: 'PACIFIC OCEAN', x: 92, y: 352, kind: 'ocean' },
  { text: 'ATLANTIC OCEAN', x: 408, y: 322, kind: 'ocean' },
  { text: 'INDIAN OCEAN', x: 668, y: 392, kind: 'ocean' },
  { text: 'PACIFIC OCEAN', x: 930, y: 330, kind: 'ocean' }
];

export function getStageMapPoint(levelId) {
  return STAGE_MAP_POINTS.find((point) => point.levelId === levelId) || null;
}
