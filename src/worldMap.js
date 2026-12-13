// Schematic world map for the stage-select screen.
//
// Coordinates use a 1000 x 560 viewBox. City positions are based on real
// longitude/latitude, with small artistic offsets in Europe so neighbouring
// stage markers remain tappable. This is an original, simplified map drawn
// for Flappy Plane rather than a geographically precise atlas.

export const WORLD_MAP_WIDTH = 1000;
export const WORLD_MAP_HEIGHT = 560;

export const STAGE_MAP_START = { city: 'London', x: 500, y: 106 };

// One marker per stage, placed at that stage's destination city.
export const STAGE_MAP_POINTS = [
  { levelId: 1, city: 'Paris', x: 516, y: 138 },
  { levelId: 2, city: 'Rome', x: 552, y: 166 },
  { levelId: 3, city: 'Athens', x: 588, y: 182 },
  { levelId: 4, city: 'Cairo', x: 604, y: 214 },
  { levelId: 5, city: 'Baghdad', x: 640, y: 192 },
  { levelId: 6, city: 'Bombay', x: 702, y: 246 },
  { levelId: 7, city: 'Calcutta', x: 746, y: 230 },
  { levelId: 8, city: 'Bangkok', x: 780, y: 266 },
  { levelId: 9, city: 'Singapore', x: 790, y: 318 },
  { levelId: 10, city: 'Manila', x: 836, y: 262 },
  { levelId: 11, city: 'Tokyo', x: 888, y: 174 },
  { levelId: 12, city: 'Midway Islands', x: 34, y: 204, wrapsMap: true },
  { levelId: 13, city: 'Honolulu', x: 82, y: 238 },
  { levelId: 14, city: 'San Francisco', x: 160, y: 168 },
  { levelId: 15, city: 'New York', x: 294, y: 156 },
  { levelId: 16, city: 'Newfoundland', x: 356, y: 126 },
  { levelId: 17, city: 'Greenland', x: 382, y: 76 },
  { levelId: 18, city: 'Reykjavik', x: 440, y: 58 },
  { levelId: 19, city: 'Dublin', x: 462, y: 94 },
  { levelId: 20, city: 'London', x: 500, y: 106 }
];

export const WORLD_MAP_LANDMASSES = [
  {
    name: 'North America',
    fill: '#4ade80',
    d: 'M18 118 L52 76 L104 58 L150 66 L190 52 L232 70 L274 96 L322 112 L356 138 L338 162 L306 152 L288 180 L260 196 L244 226 L220 248 L202 232 L184 262 L164 288 L148 262 L128 232 L96 214 L64 192 L34 160 Z'
  },
  {
    name: 'Central America',
    fill: '#22c55e',
    d: 'M168 286 L196 282 L222 304 L210 326 L188 318 L168 304 Z'
  },
  {
    name: 'Greenland',
    fill: '#e0f2fe',
    d: 'M326 58 L374 30 L416 42 L424 74 L392 104 L350 96 L324 76 Z'
  },
  {
    name: 'South America',
    fill: '#84cc16',
    d: 'M216 308 L254 290 L290 312 L304 354 L288 410 L262 472 L242 516 L228 454 L212 394 L200 344 Z'
  },
  {
    name: 'Africa',
    fill: '#fbbf24',
    d: 'M446 232 L492 206 L548 200 L592 220 L606 258 L586 306 L560 372 L536 430 L518 452 L500 396 L472 338 L448 286 Z'
  },
  {
    name: 'Madagascar',
    fill: '#f59e0b',
    d: 'M592 364 L612 380 L604 426 L586 448 L576 410 L580 378 Z'
  },
  {
    name: 'Europe',
    fill: '#34d399',
    d: 'M424 138 L444 96 L482 68 L528 62 L568 80 L592 106 L566 128 L596 148 L568 176 L538 158 L518 186 L494 158 L464 172 L444 150 L420 150 Z'
  },
  {
    name: 'British Isles',
    fill: '#4ade80',
    d: 'M466 104 L478 76 L494 66 L504 92 L492 122 L474 124 Z M448 102 L462 92 L468 112 L454 122 Z'
  },
  {
    name: 'Asia',
    fill: '#2dd4bf',
    d: 'M552 104 L622 62 L716 48 L812 62 L884 96 L914 132 L890 158 L922 182 L886 216 L850 200 L838 238 L806 262 L764 250 L724 262 L682 240 L642 240 L614 204 L580 178 L552 142 Z'
  },
  {
    name: 'India',
    fill: '#14b8a6',
    d: 'M664 238 L716 238 L702 316 L684 330 L668 282 Z'
  },
  {
    name: 'Southeast Asia',
    fill: '#2dd4bf',
    d: 'M758 248 L800 258 L790 334 L772 344 L754 292 Z'
  },
  {
    name: 'Japan',
    fill: '#5eead4',
    d: 'M892 142 L916 112 L932 120 L912 156 L894 164 Z M876 168 L896 152 L906 164 L888 184 Z'
  },
  {
    name: 'Indonesia',
    fill: '#34d399',
    d: 'M742 338 L786 326 L800 342 L762 358 L740 352 Z M812 344 L858 338 L872 354 L830 366 L810 358 Z M884 330 L920 344 L908 362 L878 350 Z'
  },
  {
    name: 'Australia',
    fill: '#fb923c',
    d: 'M800 386 L848 356 L900 364 L924 402 L896 438 L836 438 L798 416 Z'
  },
  {
    name: 'New Zealand',
    fill: '#fdba74',
    d: 'M944 442 L966 420 L978 432 L956 462 Z M930 470 L948 452 L958 464 L940 486 Z'
  }
];

export function getStageMapPoint(levelId) {
  return STAGE_MAP_POINTS.find((point) => point.levelId === levelId) || null;
}
