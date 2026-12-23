import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  LEVELS,
  MIN_LEVEL_DURATION_SEC,
  MAX_LEVEL_DURATION_SEC,
  MAX_LEVEL_KM,
  getLevel,
  getStageForProgress,
  WATER_SURFACES,
  getTimeOfDayPhase,
  speedForLevel,
  speedForProgress,
  isLastLevel
} from './config.js';
import { STRINGS } from './strings.js';
import { createLandmark } from './landmarks.js';
import { createStageProp } from './stageProps.js';
import {
  COLUMN_STYLES,
  createObstacleSystem,
  resolveObstacleStyle
} from './obstacles.js';
import { PLANES, getPlaneStats } from './planes.js';
import { createPlane } from './plane.js';

describe('LEVELS (Campaña La Vuelta al Mundo en 20 niveles)', () => {
  it('tiene veinte niveles', () => {
    expect(LEVELS).toHaveLength(20);
  });

  it('los ids son consecutivos desde 1 hasta 20', () => {
    LEVELS.forEach((level, index) => {
      expect(level.id).toBe(index + 1);
    });
  });

  it('coincide con los kilómetros reales del itinerario de 20 tramos', () => {
    const expectedKm = [
      340, 1100, 1050, 1120, 1300, 3300, 1650, 1620, 1430, 2400,
      3000, 4100, 2100, 3850, 4150, 1850, 1600, 1400, 1500, 460
    ];
    expect(LEVELS.map((l) => l.distanceKm)).toEqual(expectedKm);
  });

  it('comprime las duraciones en escala logarítmica entre 10 y 60 s', () => {
    const longest = getLevel(15);
    expect(longest.distanceKm).toBe(MAX_LEVEL_KM);
    expect(longest.durationSec).toBeCloseTo(MAX_LEVEL_DURATION_SEC, 5);
    expect(getLevel(1).durationSec).toBeCloseTo(MIN_LEVEL_DURATION_SEC, 5);
    // El nivel 6 (3300 km) ya no dura ~95 s: queda en unos 55 s.
    expect(getLevel(6).durationSec).toBeGreaterThan(50);
    expect(getLevel(6).durationSec).toBeLessThan(60);

    for (const level of LEVELS) {
      expect(level.durationSec).toBeGreaterThanOrEqual(MIN_LEVEL_DURATION_SEC);
      expect(level.durationSec).toBeLessThanOrEqual(MAX_LEVEL_DURATION_SEC);
    }
    // A más km, más duración (orden de distancia conservado).
    const byKm = [...LEVELS].sort((a, b) => a.distanceKm - b.distanceKm);
    for (let i = 1; i < byKm.length; i++) {
      expect(byKm[i].durationSec).toBeGreaterThan(byKm[i - 1].durationSec);
    }
    // Campaña perfecta: de ~19 min a ~14 min.
    const totalSec = LEVELS.reduce((sum, level) => sum + level.durationSec, 0);
    expect(totalSec).toBeGreaterThan(13 * 60);
    expect(totalSec).toBeLessThan(15 * 60);
  });

  it('encadena el hito de destino de cada nivel con el hito de salida del siguiente', () => {
    for (let i = 0; i < LEVELS.length - 1; i++) {
      expect(LEVELS[i].destinationLandmark).toBe(LEVELS[i + 1].originLandmark);
    }
    expect(LEVELS[LEVELS.length - 1].destinationLandmark).toBe(LEVELS[0].originLandmark);
  });

  it('cada nivel despega desde tierra firme y aterriza en tierra firme', () => {
    for (const level of LEVELS) {
      expect(level.stages.length).toBeGreaterThanOrEqual(3);
      const firstStage = level.stages[0];
      const lastStage = level.stages[level.stages.length - 1];
      expect(WATER_SURFACES.has(firstStage.surface)).toBe(false);
      expect(WATER_SURFACES.has(lastStage.surface)).toBe(false);
    }
  });

  it('la velocidad final es mayor que la inicial y la dificultad crece combinando hueco, separación y variación de altura', () => {
    for (const level of LEVELS) {
      expect(level.speedEnd).toBeGreaterThan(level.speedStart);
    }
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].speedStart).toBeGreaterThan(LEVELS[i - 1].speedStart);
      expect(LEVELS[i].gapSize).toBeLessThan(LEVELS[i - 1].gapSize);
      expect(LEVELS[i].spawnIntervalDist).toBeLessThan(LEVELS[i - 1].spawnIntervalDist);
      expect(LEVELS[i].maxGapStep).toBeGreaterThan(LEVELS[i - 1].maxGapStep);
    }
  });

  it('la progresión de dificultad es lineal del nivel 1 al 20 con anclajes exigentes', () => {
    const first = LEVELS[0];
    const last = LEVELS[LEVELS.length - 1];
    // Anclajes calibrados por simulación (18 dic 2026)
    expect(first.speedStart).toBeCloseTo(9.0, 2);
    expect(first.gapSize).toBeCloseTo(4.5, 3);
    expect(last.speedStart).toBeCloseTo(12.04, 2);
    expect(last.speedEnd).toBeCloseTo(13.27, 2);
    expect(last.gapSize).toBeCloseTo(3.284, 3);
    expect(last.spawnIntervalDist).toBeCloseTo(9.54, 2);
    expect(last.maxGapStep).toBeCloseTo(5.37, 2);
    // Incrementos constantes nivel a nivel (lineal, sin saltos)
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].speedStart - LEVELS[i - 1].speedStart).toBeCloseTo(0.16, 2);
      expect(LEVELS[i - 1].gapSize - LEVELS[i].gapSize).toBeCloseTo(0.064, 3);
      expect(
        LEVELS[i - 1].spawnIntervalDist - LEVELS[i].spawnIntervalDist
      ).toBeCloseTo(0.14, 2);
      expect(LEVELS[i].maxGapStep - LEVELS[i - 1].maxGapStep).toBeCloseTo(0.13, 2);
    }
  });

  it('todos los obstáculos son columnas de la ciudad de origen, sin mezcla', () => {
    const scene = new THREE.Scene();
    const obstacleSystem = createObstacleSystem(scene);

    for (const level of LEVELS) {
      expect(COLUMN_STYLES[level.originLandmark]).toBeTruthy();
      expect(COLUMN_STYLES[level.destinationLandmark]).toBeTruthy();

      const startStyle = resolveObstacleStyle(level, 0);
      expect(startStyle).toEqual({
        phase: 'origin',
        bottomCity: level.originLandmark,
        topCity: level.originLandmark,
        role: `column:${level.originLandmark}`
      });

      const midIndex = Math.floor(level.obstacleCount * 0.5);
      const midStyle = resolveObstacleStyle(level, midIndex);
      expect(midStyle).toEqual(startStyle);

      const endStyle = resolveObstacleStyle(level, level.obstacleCount - 1);
      expect(endStyle).toEqual(startStyle);

      const obsStart = obstacleSystem.spawn(10, level, 0);
      const obsMid = obstacleSystem.spawn(20, level, midIndex);
      const obsEnd = obstacleSystem.spawn(30, level, level.obstacleCount - 1);
      expect(obsStart.oscillates).toBe(false);
      expect(obsMid.oscillates).toBe(false);
      expect(obsEnd.oscillates).toBe(false);
      expect(obsStart.mesh.children).toHaveLength(2);
      expect(obsMid.mesh.children).toHaveLength(2);
      expect(obsEnd.mesh.children).toHaveLength(2);
      obstacleSystem.clear();
    }
  });

  it('cada nivel tiene un nombre traducido', () => {
    for (const level of LEVELS) {
      expect(STRINGS.en[level.nameKey]).toBeTruthy();
    }
  });

  it('construye los monumentos 3D, edificios de ciudad, granjas y barcos sin errores', () => {
    const testedLandmarks = new Set();
    const testedProps = new Set();

    for (const level of LEVELS) {
      for (const id of [level.originLandmark, level.destinationLandmark]) {
        if (!testedLandmarks.has(id)) {
          const landmark = createLandmark(id);
          expect(landmark.children.length).toBeGreaterThan(0);
          testedLandmarks.add(id);
        }
      }

      for (const stage of level.stages) {
        for (const propType of stage.propTypes) {
          if (!testedProps.has(propType)) {
            const prop = createStageProp(propType);
            expect(prop.children.length).toBeGreaterThan(0);
            testedProps.add(propType);
          }
        }
      }
    }

    expect(testedLandmarks.size).toBe(20);
  });
});

describe('getTimeOfDayPhase', () => {
  it('asigna más día (0-45%), más atardecer (45-82%) y menos noche (82-100%)', () => {
    expect(getTimeOfDayPhase(0)).toBe('day');
    expect(getTimeOfDayPhase(0.4)).toBe('day');
    expect(getTimeOfDayPhase(0.48)).toBe('sunset');
    expect(getTimeOfDayPhase(0.75)).toBe('sunset');
    expect(getTimeOfDayPhase(0.85)).toBe('night');
    expect(getTimeOfDayPhase(1)).toBe('night');
  });
});

describe('PLANES (Catálogo de 6 avionetas con físicas unificadas y atributos fijos)', () => {
  it('define 6 avionetas seleccionables con Aero Classic inicial sin ventajas y Baron Vintage', () => {
    expect(PLANES).toHaveLength(6);
    expect(PLANES[0].id).toBe('aero_classic');
    expect(PLANES[0].unlockCost).toBe(0);
    expect(PLANES[0].sizeMultiplier).toBe(1.0);
    expect(PLANES[0].magnetRadius).toBe(0);
    expect(PLANES[0].coinMultiplier).toBe(1);
    expect(PLANES[0].shieldChance).toBe(0);

    expect(PLANES.some((p) => p.id === 'baron_vintage')).toBe(true);
    expect(PLANES.map((p) => p.unlockCost)).toEqual([0, 100, 250, 450, 700, 1000]);

    const planeCtrl = createPlane();
    for (let i = 0; i < PLANES.length; i++) {
      const plane = PLANES[i];
      expect(STRINGS.en[plane.nameKey]).toBeTruthy();
      expect(STRINGS.en[plane.descKey]).toBeTruthy();
      planeCtrl.setModel(plane.id);
      expect(planeCtrl.group.children.length).toBeGreaterThan(0);

      if (i > 0) {
        expect(plane.unlockCost).toBeGreaterThan(PLANES[i - 1].unlockCost);
        expect(plane.unlockCost).toBeGreaterThanOrEqual(100);
      }
    }
  });

  it('mantiene físicas de vuelo idénticas entre avionetas (definidas en CONFIG) y mejora atributos fijos en modelos superiores', () => {
    const starter = getPlaneStats('aero_classic');
    const topRacer = getPlaneStats('apex_racer');

    expect(topRacer.hitRadius).toBeLessThan(starter.hitRadius);
    expect(topRacer.magnetRadius).toBeGreaterThan(starter.magnetRadius);
    expect(topRacer.coinMultiplier).toBeGreaterThan(starter.coinMultiplier);
    expect(topRacer.shieldChance).toBeGreaterThan(starter.shieldChance);
  });
});

describe('getStageForProgress', () => {
  it('mantiene la ambientación de origen, salvo los tramos de mar', () => {
    const level1 = getLevel(1);
    expect(getStageForProgress(level1, 0).id).toBe('london_departure_countryside');
    expect(getStageForProgress(level1, 0.45).id).toBe('english_channel');
    expect(getStageForProgress(level1, 0.65).id).toBe('london_departure_countryside');
    expect(getStageForProgress(level1, 0.95).id).toBe('london_departure_countryside');
  });

  it('reconoce todas las superficies de agua como mar, no como tierra de origen', () => {
    for (const surface of WATER_SURFACES) {
      const level = {
        stages: [
          { id: 'origen', at: 0, surface: 'countryside' },
          { id: 'mar', at: 0.4, surface },
          { id: 'destino', at: 0.9, surface: 'urban' }
        ]
      };
      expect(getStageForProgress(level, 0.5).id).toBe('mar');
      expect(getStageForProgress(level, 0.95).id).toBe('origen');
    }
  });

  it('en el nivel 12 el Pacífico se ve como mar, no como costa de Tokio', () => {
    const level12 = getLevel(12);
    const mid = getStageForProgress(level12, 0.5);
    expect(WATER_SURFACES.has(mid.surface)).toBe(true);
  });
});

describe('getLevel', () => {
  it('devuelve el nivel por id', () => {
    expect(getLevel(14).id).toBe(14);
  });

  it('cae al nivel 1 con un id desconocido', () => {
    expect(getLevel(99).id).toBe(1);
  });
});

describe('speedForLevel y speedForProgress', () => {
  const level = LEVELS[0];

  it('empieza en la velocidad inicial del nivel', () => {
    expect(speedForLevel(level, 0)).toBe(level.speedStart);
    expect(speedForProgress(level, 0)).toBe(level.speedStart);
  });

  it('termina en la velocidad final del nivel', () => {
    expect(speedForLevel(level, level.obstacleCount)).toBe(level.speedEnd);
    expect(speedForProgress(level, 1)).toBe(level.speedEnd);
  });

  it('no se sale del rango del nivel', () => {
    expect(speedForLevel(level, 999)).toBe(level.speedEnd);
    expect(speedForLevel(level, -5)).toBe(level.speedStart);
    expect(speedForProgress(level, 4)).toBe(level.speedEnd);
    expect(speedForProgress(level, -1)).toBe(level.speedStart);
  });
});

describe('isLastLevel', () => {
  it('detecta el nivel 20 como último nivel', () => {
    expect(isLastLevel(20)).toBe(true);
    expect(isLastLevel(19)).toBe(false);
    expect(isLastLevel(5)).toBe(false);
  });
});
