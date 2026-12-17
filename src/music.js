// Música sintetizada con sabor temático por zona.
//
// Una base común (secuenciador de 16 pasos, melodía + bajo + arpegio suave)
// y una variación por región: escala, tempo, timbre y patrón melódico según
// la ciudad de origen de cada nivel. Todo se genera con WebAudio en
// audio.js; aquí solo vive la lógica pura (datos y cálculo de notas),
// para poder testearla sin navegador.

// Escalas en semitonos desde la tónica.
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  // Hijaz: el color inconfundible de Oriente Medio / norte de África.
  hijaz: [0, 1, 4, 5, 7, 8, 10],
  // Raga-ish (bhairavi suave) para India.
  raga: [0, 1, 4, 5, 7, 8, 11],
  // Pelog-ish para el sudeste asiático.
  pelog: [0, 1, 3, 7, 8],
  // Insen / miyako-bushi para Japón.
  insen: [0, 1, 5, 7, 10]
};

// Patrón melódico: 16 corcheas (2 compases), grados de la escala o null
// (silencio). Cada región tiene el suyo para que se distingan de oído.
const MELODIES = {
  europe: [0, null, 2, 4, 5, null, 4, 2, 3, null, 2, 1, 2, null, null, null],
  musette: [4, 5, 4, 2, 4, null, 2, 1, 2, 3, 2, 1, 0, null, null, null],
  mediterranean: [4, null, 3, 4, 5, null, 4, 3, 2, null, 3, 2, 1, 2, null, null],
  greek: [2, 3, 4, 3, 2, null, 1, 2, 3, null, 2, 1, 0, null, 1, null],
  middleEast: [0, 1, 2, null, 3, 2, 1, 2, 0, null, 1, 2, 3, null, 2, null],
  india: [0, null, 2, 3, 4, 3, 2, 1, 2, null, 1, 2, 0, null, null, null],
  southeastAsia: [0, 2, 1, 2, 3, null, 2, 1, 0, 1, 2, null, 1, null, null, null],
  eastAsia: [0, null, 2, null, 3, 2, null, 1, 2, null, 1, null, 0, null, null, null],
  pacific: [0, null, null, 2, 3, null, 2, null, 1, null, null, 2, 0, null, null, null],
  america: [0, 2, 4, null, 5, 4, 2, null, 3, 2, 1, 2, 0, null, null, null],
  swing: [4, null, 5, 4, 2, null, 3, 2, 1, null, 2, 3, 4, null, null, null],
  folk: [0, 2, 3, 2, 1, 2, 0, null, 1, 2, 3, 4, 3, 2, null, null],
  arctic: [0, null, null, null, 2, null, null, 1, null, null, 2, null, 0, null, null, null],
  celtic: [0, 2, 4, 5, 4, 2, 3, 2, 1, 2, 3, 2, 0, null, 2, null]
};

// Temas por región. rootMidi = tónica; tempo en BPM (negra);
// wave = timbre de la melodía; bassWave = timbre del bajo.
export const REGION_THEMES = {
  europe:        { scale: 'major',           rootMidi: 60, tempo: 112, wave: 'triangle', bassWave: 'sine',     melody: 'europe' },
  musette:       { scale: 'major',           rootMidi: 62, tempo: 126, wave: 'sawtooth', bassWave: 'triangle', melody: 'musette' },
  mediterranean: { scale: 'dorian',          rootMidi: 57, tempo: 104, wave: 'triangle', bassWave: 'sine',     melody: 'mediterranean' },
  greek:         { scale: 'dorian',          rootMidi: 59, tempo: 118, wave: 'square',   bassWave: 'triangle', melody: 'greek' },
  middleEast:    { scale: 'hijaz',           rootMidi: 57, tempo: 96,  wave: 'sawtooth', bassWave: 'sine',     melody: 'middleEast' },
  india:         { scale: 'raga',            rootMidi: 59, tempo: 92,  wave: 'triangle', bassWave: 'sine',     melody: 'india', drone: true },
  southeastAsia: { scale: 'pelog',           rootMidi: 62, tempo: 108, wave: 'sine',     bassWave: 'sine',     melody: 'southeastAsia' },
  eastAsia:      { scale: 'insen',           rootMidi: 62, tempo: 84,  wave: 'sine',     bassWave: 'sine',     melody: 'eastAsia' },
  pacific:       { scale: 'majorPentatonic', rootMidi: 60, tempo: 100, wave: 'triangle', bassWave: 'sine',     melody: 'pacific' },
  america:       { scale: 'majorPentatonic', rootMidi: 57, tempo: 120, wave: 'triangle', bassWave: 'triangle', melody: 'america' },
  swing:         { scale: 'major',           rootMidi: 58, tempo: 132, wave: 'square',   bassWave: 'triangle', melody: 'swing' },
  folk:          { scale: 'dorian',          rootMidi: 55, tempo: 106, wave: 'triangle', bassWave: 'sine',     melody: 'folk' },
  arctic:        { scale: 'minorPentatonic', rootMidi: 55, tempo: 76,  wave: 'sine',     bassWave: 'sine',     melody: 'arctic' },
  celtic:        { scale: 'dorian',          rootMidi: 62, tempo: 138, wave: 'square',   bassWave: 'triangle', melody: 'celtic' }
};

// Región según la ciudad de origen de cada nivel (1-20).
const LEVEL_REGIONS = [
  'europe',        // 1  London
  'musette',       // 2  Paris
  'mediterranean', // 3  Rome
  'greek',         // 4  Athens
  'middleEast',    // 5  Cairo
  'middleEast',    // 6  Baghdad
  'india',         // 7  Bombay
  'india',         // 8  Calcutta
  'southeastAsia', // 9  Bangkok
  'southeastAsia', // 10 Singapore
  'pacific',       // 11 Manila
  'eastAsia',      // 12 Tokyo
  'pacific',       // 13 Midway Islands
  'pacific',       // 14 Honolulu
  'america',       // 15 San Francisco
  'swing',         // 16 New York
  'folk',          // 17 Newfoundland
  'arctic',        // 18 Greenland
  'arctic',        // 19 Reykjavik
  'celtic'         // 20 Dublin
];

export const STEPS_PER_LOOP = 16;

// Tema musical de un nivel (1-20). Fuera de rango, tema base europeo.
export function themeForLevel(levelId) {
  const region = LEVEL_REGIONS[levelId - 1] || 'europe';
  return { region, ...REGION_THEMES[region] };
}

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Frecuencia de un grado de la escala del tema. Los grados que pasan de
// la escala suben de octava; los negativos bajan.
export function degreeFreq(theme, degree, octaveShift = 0) {
  const scale = SCALES[theme.scale];
  const len = scale.length;
  const octave = Math.floor(degree / len) + octaveShift;
  const semitone = scale[((degree % len) + len) % len];
  return midiToFreq(theme.rootMidi + semitone + octave * 12);
}

// Nota de melodía en un paso del bucle: frecuencia o null si hay silencio.
export function melodyFreqAt(theme, step) {
  const degree = MELODIES[theme.melody][step % STEPS_PER_LOOP];
  if (degree === null || degree === undefined) return null;
  return degreeFreq(theme, degree, 1);
}

// Bajo: tónica y quinta alternando por compás, en los tiempos fuertes.
export function bassFreqAt(theme, step) {
  const s = step % STEPS_PER_LOOP;
  if (s === 0 || s === 8) return degreeFreq(theme, 0, -1);
  if (s === 4 || s === 12) return degreeFreq(theme, 4, -1);
  return null;
}

// Arpegio suave de acompañamiento en las corcheas impares.
export function arpFreqAt(theme, step) {
  const s = step % STEPS_PER_LOOP;
  if (s % 2 === 0) return null;
  const degrees = [0, 2, 4, 2];
  return degreeFreq(theme, degrees[Math.floor(s / 2) % degrees.length], 1);
}

// Duración de una corchea en segundos según el tempo del tema.
export function stepDuration(theme) {
  return 60 / theme.tempo / 2;
}
