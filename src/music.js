// Música sintetizada con sabor temático por zona.
//
// Cada tema es un bucle de 8 compases (64 corcheas) con progresión de
// acordes propia, melodía con fraseo (motivo, variación, respiro y
// resolución), bajo que sigue la armonía, colchón de acordes, arpegio
// y percusión suave. La versión anterior era un bucle de 2 compases
// sin acordes: sonaba repetitiva y cutre en cuanto llevabas un minuto.
//
// Aquí solo vive la lógica pura (datos y cálculo de notas), para poder
// testearla sin navegador; la síntesis está en audio.js.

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

// Motivo melódico de cada región: 16 corcheas (2 compases), grados de
// la escala o null (silencio). El bucle completo lo desarrolla en
// cuatro frases de 2 compases: motivo, variación, respiro y cierre.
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
// instrument = timbre de la melodía (ver audio.js);
// progression = raíz de acorde (grado de la escala) de cada uno de los
// 8 compases; percussion = 0..1, cuánto ritmo lleva el tema.
export const REGION_THEMES = {
  // Londres: I–vi–IV–V, la progresión pop de toda la vida, flauta dulce.
  europe:        { scale: 'major',           rootMidi: 60, tempo: 104, instrument: 'flute',     melody: 'europe',        progression: [0, 5, 3, 4, 0, 5, 3, 4], percussion: 0.55 },
  musette:       { scale: 'major',           rootMidi: 62, tempo: 122, instrument: 'accordion', melody: 'musette',       progression: [0, 3, 4, 4, 0, 5, 1, 4], percussion: 0.7 },
  mediterranean: { scale: 'dorian',          rootMidi: 57, tempo: 100, instrument: 'mandolin',  melody: 'mediterranean', progression: [0, 3, 6, 0, 0, 3, 4, 0], percussion: 0.6 },
  greek:         { scale: 'dorian',          rootMidi: 59, tempo: 112, instrument: 'bouzouki',  melody: 'greek',         progression: [0, 6, 3, 0, 0, 6, 4, 0], percussion: 0.75 },
  middleEast:    { scale: 'hijaz',           rootMidi: 57, tempo: 94,  instrument: 'oud',       melody: 'middleEast',    progression: [0, 0, 6, 0, 3, 2, 1, 0], percussion: 0.65 },
  india:         { scale: 'raga',            rootMidi: 59, tempo: 90,  instrument: 'sitar',     melody: 'india',         progression: [0, 0, 3, 0, 0, 4, 3, 0], percussion: 0.5, drone: true },
  southeastAsia: { scale: 'pelog',           rootMidi: 62, tempo: 104, instrument: 'gamelan',   melody: 'southeastAsia', progression: [0, 3, 4, 0, 0, 3, 1, 0], percussion: 0.45 },
  eastAsia:      { scale: 'insen',           rootMidi: 62, tempo: 82,  instrument: 'koto',      melody: 'eastAsia',      progression: [0, 3, 4, 0, 0, 3, 4, 0], percussion: 0.25 },
  pacific:       { scale: 'majorPentatonic', rootMidi: 60, tempo: 98,  instrument: 'ukulele',   melody: 'pacific',       progression: [0, 3, 4, 3, 0, 3, 4, 4], percussion: 0.6 },
  america:       { scale: 'majorPentatonic', rootMidi: 57, tempo: 116, instrument: 'banjo',     melody: 'america',       progression: [0, 3, 0, 4, 0, 3, 4, 0], percussion: 0.7 },
  swing:         { scale: 'major',           rootMidi: 58, tempo: 126, instrument: 'clarinet',  melody: 'swing',         progression: [0, 5, 1, 4, 0, 5, 1, 4], percussion: 0.85, walkingBass: true },
  folk:          { scale: 'dorian',          rootMidi: 55, tempo: 102, instrument: 'fiddle',    melody: 'folk',          progression: [0, 6, 3, 6, 0, 6, 4, 0], percussion: 0.55 },
  arctic:        { scale: 'minorPentatonic', rootMidi: 55, tempo: 74,  instrument: 'pad',       melody: 'arctic',        progression: [0, 3, 4, 3, 0, 3, 4, 0], percussion: 0.15 },
  celtic:        { scale: 'dorian',          rootMidi: 62, tempo: 132, instrument: 'whistle',   melody: 'celtic',        progression: [0, 3, 6, 3, 0, 3, 4, 0], percussion: 0.8 }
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

// Bucle completo: 8 compases de 8 corcheas. A ~104 BPM son ~18 s,
// frente a los ~4 s del bucle anterior.
export const STEPS_PER_BAR = 8;
export const BARS_PER_LOOP = 8;
export const STEPS_PER_LOOP = STEPS_PER_BAR * BARS_PER_LOOP;

// Dinámica por compás: la frase respira (compases 5-6 más flojos)
// en vez de sonar todo al mismo volumen todo el rato.
const BAR_INTENSITY = [0.85, 0.95, 1, 0.9, 0.62, 0.78, 1, 0.88];

export function barIntensity(step) {
  return BAR_INTENSITY[Math.floor(step / STEPS_PER_BAR) % BARS_PER_LOOP];
}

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

// Raíz del acorde del compás al que pertenece el paso.
export function chordRootAt(theme, step) {
  const bar = Math.floor(step / STEPS_PER_BAR) % BARS_PER_LOOP;
  return theme.progression[bar];
}

// Grados de la tríada del acorde (raíz, tercera y quinta diatónicas).
function chordDegrees(theme, step) {
  const root = chordRootAt(theme, step);
  return [root, root + 2, root + 4];
}

// Acerca un grado a la nota de acorde más cercana. Se aplica en los
// tiempos fuertes para que la melodía case con la progresión en vez
// de flotar sobre un bordón, que era gran parte de lo cutre.
function snapToChord(theme, degree, step) {
  const len = SCALES[theme.scale].length;
  const tones = new Set(chordDegrees(theme, step).map((d) => ((d % len) + len) % len));
  for (let dist = 0; dist <= 3; dist++) {
    for (const candidate of [degree - dist, degree + dist]) {
      if (tones.has(((candidate % len) + len) % len)) return candidate;
    }
  }
  return degree;
}

// Desarrollo del motivo en las cuatro frases del bucle.
// Devuelve { degree, durationSteps } o null si hay silencio.
function melodyDegreeAt(theme, step) {
  const motif = MELODIES[theme.melody];
  const section = Math.floor(step / 16) % 4;
  const pos = step % 16;
  const base = motif[pos];

  if (section === 0) {
    // Motivo tal cual.
    return base === null ? null : { degree: base, durationSteps: 1.6 };
  }
  if (section === 1) {
    // Variación: primera mitad una tercera arriba, cierre en la tónica.
    if (pos >= 12) {
      const ending = [2, null, 0, null][pos - 12];
      return ending === null ? null : { degree: ending, durationSteps: pos === 14 ? 3.2 : 1.6 };
    }
    return base === null ? null : { degree: base + (pos < 8 ? 2 : 0), durationSteps: 1.6 };
  }
  if (section === 2) {
    // Respiro: solo notas largas en tiempos fuertes, sin arpegio.
    if (base === null || pos % 4 !== 0) return null;
    return { degree: base + (pos >= 8 ? 2 : 0), durationSteps: 3.6 };
  }
  // Cierre: arranque del motivo y bajada a la tónica para enlazar.
  if (pos < 8) {
    return base === null ? null : { degree: base, durationSteps: 1.6 };
  }
  const turnaround = [4, null, 3, 2, 1, null, 0, null][pos - 8];
  return turnaround === null
    ? null
    : { degree: turnaround, durationSteps: pos === 14 ? 3.2 : 1.6 };
}

// Nota de melodía en un paso: { freq, durationSteps, velocity } o null.
export function melodyNoteAt(theme, step) {
  const s = ((step % STEPS_PER_LOOP) + STEPS_PER_LOOP) % STEPS_PER_LOOP;
  const note = melodyDegreeAt(theme, s);
  if (!note) return null;
  // En tiempos fuertes la nota se ajusta al acorde del compás.
  const degree = s % 4 === 0 ? snapToChord(theme, note.degree, s) : note.degree;
  const accent = s % STEPS_PER_BAR === 0 ? 1 : s % 2 === 0 ? 0.88 : 0.76;
  return {
    freq: degreeFreq(theme, degree, 1),
    durationSteps: note.durationSteps,
    velocity: accent * barIntensity(s)
  };
}

// Compatibilidad: solo la frecuencia.
export function melodyFreqAt(theme, step) {
  return melodyNoteAt(theme, step)?.freq ?? null;
}

// Bajo que sigue la progresión: raíz en el 1, raíz/quinta en el 3 y
// quinta de paso al final del compás. En swing, bajo caminante.
export function bassNoteAt(theme, step) {
  const s = ((step % STEPS_PER_LOOP) + STEPS_PER_LOOP) % STEPS_PER_LOOP;
  const inBar = s % STEPS_PER_BAR;
  const root = chordRootAt(theme, s);
  let degree = null;
  let durationSteps = 3.4;
  if (theme.walkingBass) {
    if (inBar === 0) degree = root;
    else if (inBar === 2) degree = root + 2;
    else if (inBar === 4) degree = root + 4;
    else if (inBar === 6) degree = root + 5;
    durationSteps = 1.9;
  } else if (inBar === 0) {
    degree = root;
  } else if (inBar === 4) {
    degree = root + 4;
  } else if (inBar === 6) {
    degree = root + 4;
    durationSteps = 1.7;
  }
  if (degree === null) return null;
  return {
    freq: degreeFreq(theme, degree, -1),
    durationSteps,
    velocity: (inBar === 0 ? 1 : 0.82) * barIntensity(s)
  };
}

export function bassFreqAt(theme, step) {
  return bassNoteAt(theme, step)?.freq ?? null;
}

// Colchón: tríada del acorde al empezar cada compás, sostenida.
export function chordFreqsAt(theme, step) {
  const s = ((step % STEPS_PER_LOOP) + STEPS_PER_LOOP) % STEPS_PER_LOOP;
  if (s % STEPS_PER_BAR !== 0) return null;
  return chordDegrees(theme, s).map((degree) => degreeFreq(theme, degree, 0));
}

// Arpegio de notas del acorde en corcheas impares; calla en el
// respiro (compases 5-6) para que la frase tenga aire.
export function arpNoteAt(theme, step) {
  const s = ((step % STEPS_PER_LOOP) + STEPS_PER_LOOP) % STEPS_PER_LOOP;
  if (s % 2 === 0) return null;
  const bar = Math.floor(s / STEPS_PER_BAR);
  if (bar === 4 || bar === 5) return null;
  const pattern = [0, 2, 4, 2];
  const degree = chordRootAt(theme, s) + pattern[Math.floor((s % STEPS_PER_BAR) / 2)];
  return {
    freq: degreeFreq(theme, degree, 1),
    durationSteps: 1.3,
    velocity: barIntensity(s)
  };
}

export function arpFreqAt(theme, step) {
  return arpNoteAt(theme, step)?.freq ?? null;
}

// Percusión suave: bombo en 1 y 3, palmada en 2 y 4, charles en las
// corcheas a contratiempo. La intensidad del tema decide cuánto hay;
// en el respiro queda solo el charles.
export function percussionAt(theme, step) {
  const s = ((step % STEPS_PER_LOOP) + STEPS_PER_LOOP) % STEPS_PER_LOOP;
  const inBar = s % STEPS_PER_BAR;
  const bar = Math.floor(s / STEPS_PER_BAR);
  const level = theme.percussion ?? 0.5;
  if (level <= 0) return [];
  const hits = [];
  const breathing = bar === 4 || bar === 5;
  if (!breathing && level > 0.35 && (inBar === 0 || inBar === 4)) {
    hits.push({ type: 'kick', velocity: (inBar === 0 ? 1 : 0.8) * level * barIntensity(s) });
  }
  if (!breathing && level >= 0.55 && (inBar === 2 || inBar === 6)) {
    hits.push({ type: 'clap', velocity: 0.8 * level * barIntensity(s) });
  }
  if (inBar % 2 === 1) {
    hits.push({ type: 'hat', velocity: (breathing ? 0.35 : 0.6) * level * barIntensity(s) });
  } else if (level > 0.7 && inBar % 2 === 0) {
    hits.push({ type: 'hat', velocity: 0.25 * level * barIntensity(s) });
  }
  return hits;
}

// Duración de una corchea en segundos según el tempo del tema.
export function stepDuration(theme) {
  return 60 / theme.tempo / 2;
}
