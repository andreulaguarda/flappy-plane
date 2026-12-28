import { describe, it, expect } from 'vitest';
import {
  themeForLevel,
  midiToFreq,
  degreeFreq,
  melodyFreqAt,
  melodyNoteAt,
  bassFreqAt,
  bassNoteAt,
  arpFreqAt,
  chordRootAt,
  chordFreqsAt,
  percussionAt,
  barIntensity,
  stepDuration,
  STEPS_PER_LOOP
} from './music.js';

describe('themeForLevel', () => {
  it('asigna una región temática a cada uno de los 20 niveles', () => {
    const regions = [];
    for (let id = 1; id <= 20; id++) {
      const theme = themeForLevel(id);
      expect(theme.region).toBeTruthy();
      expect(theme.tempo).toBeGreaterThan(0);
      regions.push(theme.region);
    }
    // Hay variedad real de zonas, no un único tema para todo
    expect(new Set(regions).size).toBeGreaterThanOrEqual(10);
  });

  it('cada zona suena a su región', () => {
    expect(themeForLevel(1).region).toBe('europe'); // London
    expect(themeForLevel(5).region).toBe('middleEast'); // Cairo
    expect(themeForLevel(7).region).toBe('india'); // Bombay
    expect(themeForLevel(12).region).toBe('eastAsia'); // Tokyo
    expect(themeForLevel(14).region).toBe('pacific'); // Honolulu
    expect(themeForLevel(16).region).toBe('swing'); // New York
    expect(themeForLevel(20).region).toBe('celtic'); // Dublin
  });

  it('fuera de rango cae al tema base', () => {
    expect(themeForLevel(0).region).toBe('europe');
    expect(themeForLevel(99).region).toBe('europe');
  });
});

describe('frecuencias', () => {
  it('midiToFreq: A4 = 440 Hz y la octava dobla', () => {
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });

  it('degreeFreq respeta la escala y sube de octava al pasarla', () => {
    const theme = themeForLevel(1); // mayor, tónica Do4 (60)
    expect(degreeFreq(theme, 0)).toBeCloseTo(midiToFreq(60));
    expect(degreeFreq(theme, 2)).toBeCloseTo(midiToFreq(64));
    expect(degreeFreq(theme, 7)).toBeCloseTo(midiToFreq(72));
    expect(degreeFreq(theme, -1)).toBeCloseTo(midiToFreq(59));
  });

  it('la escala hijaz tiene su segunda menor característica', () => {
    const theme = themeForLevel(5);
    const ratio = degreeFreq(theme, 1) / degreeFreq(theme, 0);
    expect(ratio).toBeCloseTo(Math.pow(2, 1 / 12), 5);
  });
});

describe('patrones del bucle', () => {
  it('el bucle es de 8 compases (64 corcheas), no de 2', () => {
    expect(STEPS_PER_LOOP).toBe(64);
  });

  it('la melodía tiene notas y silencios en todo el bucle', () => {
    for (let id = 1; id <= 20; id++) {
      const theme = themeForLevel(id);
      const notes = [];
      for (let step = 0; step < STEPS_PER_LOOP; step++) {
        notes.push(melodyFreqAt(theme, step));
      }
      expect(notes.some((n) => n !== null)).toBe(true);
      expect(notes.some((n) => n === null)).toBe(true);
      notes.filter(Boolean).forEach((freq) => {
        expect(freq).toBeGreaterThan(200);
        expect(freq).toBeLessThan(2000);
      });
    }
  });

  it('la melodía varía entre frases: no se repite cada 2 compases', () => {
    const theme = themeForLevel(1);
    const phrase = (from) =>
      Array.from({ length: 16 }, (_, i) => melodyFreqAt(theme, from + i));
    const [a, b, c, d] = [phrase(0), phrase(16), phrase(32), phrase(48)];
    expect(b).not.toEqual(a);
    expect(c).not.toEqual(a);
    expect(d).not.toEqual(a);
    // El respiro (frase 3) es más ralo que el motivo
    const count = (p) => p.filter(Boolean).length;
    expect(count(c)).toBeLessThan(count(a));
  });

  it('cada tema tiene progresión de 8 acordes y el bajo la sigue', () => {
    for (let id = 1; id <= 20; id++) {
      const theme = themeForLevel(id);
      expect(theme.progression).toHaveLength(8);
      // La progresión se mueve: no es un bordón de un solo acorde
      expect(new Set(theme.progression).size).toBeGreaterThan(1);
    }
    const theme = themeForLevel(1); // I vi IV V...
    expect(chordRootAt(theme, 0)).toBe(0);
    expect(chordRootAt(theme, 8)).toBe(5);
    expect(chordRootAt(theme, 16)).toBe(3);
    // El bajo del compás 2 arranca en la raíz de vi, no en la tónica
    expect(bassNoteAt(theme, 8).freq).toBeCloseTo(degreeFreq(theme, 5, -1));
  });

  it('el colchón suena al empezar cada compás con la tríada del acorde', () => {
    const theme = themeForLevel(1);
    expect(chordFreqsAt(theme, 0)).toHaveLength(3);
    expect(chordFreqsAt(theme, 0)[0]).toBeCloseTo(degreeFreq(theme, 0, 0));
    expect(chordFreqsAt(theme, 8)[0]).toBeCloseTo(degreeFreq(theme, 5, 0));
    expect(chordFreqsAt(theme, 1)).toBeNull();
  });

  it('el bajo suena solo en tiempos fuertes', () => {
    const theme = themeForLevel(1);
    expect(bassFreqAt(theme, 0)).not.toBeNull();
    expect(bassFreqAt(theme, 4)).not.toBeNull();
    expect(bassFreqAt(theme, 1)).toBeNull();
    expect(bassFreqAt(theme, 3)).toBeNull();
  });

  it('el arpegio va en corcheas impares y calla en el respiro', () => {
    const theme = themeForLevel(1);
    expect(arpFreqAt(theme, 0)).toBeNull();
    expect(arpFreqAt(theme, 1)).not.toBeNull();
    // Compás 5 (pasos 32-39): sin arpegio
    expect(arpFreqAt(theme, 33)).toBeNull();
  });

  it('la percusión marca el pulso y baja en el respiro', () => {
    const theme = themeForLevel(1);
    const typesAt = (step) => percussionAt(theme, step).map((h) => h.type);
    expect(typesAt(0)).toContain('kick');
    expect(typesAt(2)).toContain('clap');
    expect(typesAt(1)).toContain('hat');
    // En el respiro no hay bombo ni palmada
    expect(typesAt(32)).not.toContain('kick');
    expect(typesAt(34)).not.toContain('clap');
    // El Ártico casi no lleva ritmo
    const arctic = themeForLevel(18);
    const hits = Array.from({ length: STEPS_PER_LOOP }, (_, s) => percussionAt(arctic, s)).flat();
    expect(hits.every((h) => h.type === 'hat')).toBe(true);
  });

  it('la dinámica respira: el respiro suena más flojo que el clímax', () => {
    expect(barIntensity(32)).toBeLessThan(barIntensity(16));
    const theme = themeForLevel(1);
    const velocities = Array.from({ length: STEPS_PER_LOOP }, (_, s) => melodyNoteAt(theme, s)?.velocity ?? 0);
    expect(Math.max(...velocities)).toBeLessThanOrEqual(1);
  });

  it('stepDuration: corchea según tempo', () => {
    expect(stepDuration({ tempo: 120 })).toBeCloseTo(0.25);
    expect(stepDuration({ tempo: 60 })).toBeCloseTo(0.5);
  });
});
