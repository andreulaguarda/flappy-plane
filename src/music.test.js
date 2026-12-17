import { describe, it, expect } from 'vitest';
import {
  themeForLevel,
  midiToFreq,
  degreeFreq,
  melodyFreqAt,
  bassFreqAt,
  arpFreqAt,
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
  it('la melodía tiene notas y silencios en 16 pasos', () => {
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

  it('el bajo suena solo en tiempos fuertes', () => {
    const theme = themeForLevel(1);
    expect(bassFreqAt(theme, 0)).not.toBeNull();
    expect(bassFreqAt(theme, 4)).not.toBeNull();
    expect(bassFreqAt(theme, 1)).toBeNull();
    expect(bassFreqAt(theme, 3)).toBeNull();
  });

  it('el arpegio va en corcheas impares', () => {
    const theme = themeForLevel(1);
    expect(arpFreqAt(theme, 0)).toBeNull();
    expect(arpFreqAt(theme, 1)).not.toBeNull();
  });

  it('stepDuration: corchea según tempo', () => {
    expect(stepDuration({ tempo: 120 })).toBeCloseTo(0.25);
    expect(stepDuration({ tempo: 60 })).toBeCloseTo(0.5);
  });
});
