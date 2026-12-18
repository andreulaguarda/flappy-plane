import { describe, it, expect } from 'vitest';
import {
  MAX_LEVEL_DURATION_SEC,
  MAX_LEVEL_KM,
  KM_PER_SECOND,
  formatDistance,
  levelDistanceKm,
  levelDurationSec,
  takeoffScrollUnits,
  landingScrollUnits,
  landingDistanceFraction,
  routeKmPerScrollUnit
} from './distance.js';

describe('formatDistance', () => {
  it('muestra siempre kilómetros enteros sin metros', () => {
    expect(formatDistance(0)).toBe('0 km');
    expect(formatDistance(42.9)).toBe('42 km');
    expect(formatDistance(340)).toBe('340 km');
    expect(formatDistance(4150)).toBe('4150 km');
  });

  it('protege contra valores no válidos o negativos', () => {
    expect(formatDistance(-20)).toBe('0 km');
    expect(formatDistance(Number.NaN)).toBe('0 km');
    expect(formatDistance(null)).toBe('0 km');
  });
});

describe('levelDistanceKm y levelDurationSec', () => {
  it('devuelve los kilómetros reales del nivel', () => {
    expect(levelDistanceKm({ distanceKm: 340 })).toBe(340);
    expect(levelDistanceKm({ distanceKm: 4150 })).toBe(4150);
  });

  it('asigna 120 segundos al nivel más largo (4150 km)', () => {
    expect(levelDurationSec({ distanceKm: MAX_LEVEL_KM })).toBe(MAX_LEVEL_DURATION_SEC);
  });

  it('calcula duraciones proporcionales manteniendo km/s constante', () => {
    const londonParis = { distanceKm: 340 };
    const parisRome = { distanceKm: 1100 };
    expect(levelDurationSec(londonParis)).toBeCloseTo(340 / KM_PER_SECOND, 5);
    expect(levelDurationSec(parisRome)).toBeCloseTo(1100 / KM_PER_SECOND, 5);
  });
});

describe('contador de km sincronizado con el movimiento', () => {
  const takeoff = { speedStart: 8.55, duration: 1.75, speedStartFactor: 0.55, speedRamp: 0.4 };
  const landing = { startSpeed: 9.4, duration: 2.1, touchdownAt: 0.7, speedAtTouchdown: 0.88 };

  it('integra el perfil de aceleración del despegue', () => {
    // Numérico: velocidad media entre el factor inicial y crucero.
    let numeric = 0;
    const steps = 10000;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const rampT = Math.min(1, t / takeoff.speedRamp);
      const easeOut = 1 - (1 - rampT) * (1 - rampT);
      const factor = takeoff.speedStartFactor + (1 - takeoff.speedStartFactor) * easeOut;
      numeric += (takeoff.duration / steps) * takeoff.speedStart * factor;
    }
    expect(takeoffScrollUnits(takeoff)).toBeCloseTo(numeric, 3);
    expect(takeoffScrollUnits(takeoff)).toBeGreaterThan(0);
  });

  it('integra el perfil de frenado del aterrizaje', () => {
    let numeric = 0;
    const steps = 10000;
    const ease = (x) => x * x * (3 - 2 * x);
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      let speed;
      if (t < landing.touchdownAt) {
        const smooth = ease(t / landing.touchdownAt);
        speed = landing.startSpeed * (1 + (landing.speedAtTouchdown - 1) * smooth);
      } else {
        const ground = ease((t - landing.touchdownAt) / (1 - landing.touchdownAt));
        speed = landing.startSpeed * landing.speedAtTouchdown * (1 - ground);
      }
      numeric += (landing.duration / steps) * speed;
    }
    expect(landingScrollUnits(landing)).toBeCloseTo(numeric, 3);
  });

  it('la fracción de aterrizaje va de 0 a 1 frenando', () => {
    const opts = { touchdownAt: 0.7, speedAtTouchdown: 0.88 };
    expect(landingDistanceFraction(0, opts)).toBe(0);
    expect(landingDistanceFraction(1, opts)).toBeCloseTo(1, 10);
    expect(landingDistanceFraction(0.5, opts)).toBeGreaterThan(0.5);
    // Al final, rodando despacio, la fracción apenas avanza.
    const lastTenth = landingDistanceFraction(1, opts) - landingDistanceFraction(0.9, opts);
    const firstTenth = landingDistanceFraction(0.1, opts) - landingDistanceFraction(0, opts);
    expect(lastTenth).toBeLessThan(firstTenth / 3);
  });

  it('la tasa calibrada suma los km del nivel entre todas las fases', () => {
    const level = { distanceKm: 4150, spawnIntervalDist: 10.29, obstacleCount: 108 };
    const takeoffUnits = takeoffScrollUnits(takeoff);
    const landingUnits = landingScrollUnits(landing);
    const rate = routeKmPerScrollUnit(level, {
      planeAnchorX: -3.2,
      takeoffUnits,
      landingUnits,
      approachUnits: 26
    });
    const playingUnits = 16 - -3.2 + 1.15 + (level.obstacleCount - 1) * level.spawnIntervalDist;
    const total = rate * (takeoffUnits + playingUnits + (8 - 1.15) + 26 + landingUnits);
    expect(total).toBeCloseTo(level.distanceKm, 6);
    // El despegue ya suma km rodando en pista y el aterrizaje reserva los suyos.
    expect(rate * takeoffUnits).toBeGreaterThan(10);
    expect(rate * landingUnits).toBeGreaterThan(10);
  });
});
