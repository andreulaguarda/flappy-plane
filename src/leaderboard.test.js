import { describe, it, expect } from 'vitest';
import { campaignScore, formatKm, submitCampaignScore } from './leaderboard.js';
import { LEVELS } from './levels.js';

const FAKE_LEVELS = [
  { id: 1, distanceKm: 340 },
  { id: 2, distanceKm: 1100 },
  { id: 3, distanceKm: 1050 }
];

describe('campaignScore', () => {
  it('sin marcas guardadas da 0 km y 0 %', () => {
    expect(campaignScore({}, FAKE_LEVELS)).toEqual({
      km: 0,
      totalKm: 2490,
      percent: 0
    });
    expect(campaignScore(null, FAKE_LEVELS).km).toBe(0);
    expect(campaignScore(undefined, null)).toEqual({ km: 0, totalKm: 0, percent: 0 });
  });

  it('suma la mejor distancia de cada nivel', () => {
    const score = campaignScore({ 1: 340, 2: 500 }, FAKE_LEVELS);
    expect(score.km).toBe(840);
    expect(score.percent).toBeCloseTo((840 / 2490) * 100);
  });

  it('acota cada nivel a su distancia: repetir no suma más allá del tope', () => {
    const score = campaignScore({ 1: 99999, 2: 1100, 3: 1050 }, FAKE_LEVELS);
    expect(score.km).toBe(2490);
    expect(score.percent).toBe(100);
  });

  it('ignora marcas de niveles que no existen y valores inválidos', () => {
    const score = campaignScore({ 1: 100, 99: 5000, 2: 'abc', 3: -50 }, FAKE_LEVELS);
    expect(score.km).toBe(100);
  });

  it('con la campaña real el máximo es la vuelta al mundo: 39.320 km', () => {
    const allComplete = Object.fromEntries(
      LEVELS.map((level) => [level.id, level.distanceKm])
    );
    const score = campaignScore(allComplete, LEVELS);
    expect(score.totalKm).toBe(39320);
    expect(score.km).toBe(39320);
    expect(score.percent).toBe(100);
  });
});

describe('formatKm', () => {
  it('pone separador de miles', () => {
    expect(formatKm(39320)).toBe('39,320');
    expect(formatKm(840)).toBe('840');
    expect(formatKm(0)).toBe('0');
  });

  it('sanea valores inválidos', () => {
    expect(formatKm(Number.NaN)).toBe('0');
    expect(formatKm(-12)).toBe('0');
    expect(formatKm(1234.9)).toBe('1,234');
  });
});

describe('submitCampaignScore', () => {
  it('en web todavía no envía nada (Play Games irá en Android)', async () => {
    await expect(submitCampaignScore(1234)).resolves.toBe(false);
  });
});
