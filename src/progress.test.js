import { describe, it, expect } from 'vitest';
import {
  normalizeProgress,
  normalizeBests,
  unlockNextLevel,
  updateBests,
  loadProgress,
  saveProgress,
  loadBests,
  saveBests,
  normalizeCoins,
  loadCoins,
  saveCoins,
  normalizeHangar,
  loadHangar,
  saveHangar,
  selectPlane,
  unlockPlane,
  firstUnbeatenLevelId,
  deriveProgress,
  resetGameProgress
} from './progress.js';
import { LEVELS } from './levels.js';

function createStorage(entries = {}) {
  return {
    getItem(key) {
      return entries[key] ?? null;
    },
    setItem(key, value) {
      entries[key] = value;
    },
    removeItem(key) {
      delete entries[key];
    },
    entries
  };
}

describe('normalizeProgress', () => {
  it('empieza en el nivel 1 si no hay datos', () => {
    expect(normalizeProgress(null, 20)).toEqual({ unlocked: 1 });
  });

  it('acota el progreso entre 1 y el máximo de 20 niveles', () => {
    expect(normalizeProgress({ unlocked: 0 }, 20)).toEqual({ unlocked: 1 });
    expect(normalizeProgress({ unlocked: 42 }, 20)).toEqual({ unlocked: 20 });
  });
});

describe('unlockNextLevel', () => {
  it('desbloquea el siguiente nivel al completar el actual', () => {
    expect(unlockNextLevel({ unlocked: 1 }, 1, 20)).toEqual({ unlocked: 2 });
  });

  it('no retrocede si ya había más progreso', () => {
    expect(unlockNextLevel({ unlocked: 14 }, 3, 20)).toEqual({ unlocked: 14 });
  });

  it('completar un nivel desbloquea el siguiente aunque el guardado vaya por detrás', () => {
    expect(unlockNextLevel({ unlocked: 1 }, 3, 20)).toEqual({ unlocked: 4 });
  });

  it('no pasa del último nivel (20)', () => {
    expect(unlockNextLevel({ unlocked: 20 }, 20, 20)).toEqual({ unlocked: 20 });
  });
});

describe('updateBests', () => {
  it('guarda el récord en kilómetros de un nivel', () => {
    expect(updateBests({}, 2, 1100)).toEqual({ 2: 1100 });
  });

  it('solo reemplaza si mejora', () => {
    expect(updateBests({ 2: 850 }, 2, 420)).toEqual({ 2: 850 });
    expect(updateBests({ 2: 850 }, 2, 1100)).toEqual({ 2: 1100 });
  });

  it('normaliza datos corruptos', () => {
    expect(normalizeBests({ 1: '340', bad: 4, 0: 7, 2: -1 })).toEqual({ 1: 340 });
  });
});

describe('almacenamiento', () => {
  it('guarda y recupera el progreso de la campaña de 20 niveles', () => {
    const storage = createStorage();
    saveProgress({ unlocked: 12 }, storage);
    expect(loadProgress(20, storage)).toEqual({ unlocked: 12 });
  });

  it('guarda y recupera los récords en kilómetros por nivel', () => {
    const storage = createStorage();
    saveBests({ 1: 340, 2: 1100, 15: 4150 }, storage);
    expect(loadBests(storage)).toEqual({ 1: 340, 2: 1100, 15: 4150 });
  });

  it('empieza vacío si no hay récords guardados', () => {
    expect(loadBests(createStorage())).toEqual({});
  });
});

describe('monedas', () => {
  it('normaliza valores no válidos a cero', () => {
    expect(normalizeCoins(null)).toBe(0);
    expect(normalizeCoins(-4)).toBe(0);
    expect(normalizeCoins('abc')).toBe(0);
  });

  it('redondea hacia abajo y acepta cadenas numéricas', () => {
    expect(normalizeCoins('12.9')).toBe(12);
    expect(normalizeCoins(7)).toBe(7);
  });

  it('guarda y recupera la cartera', () => {
    const storage = createStorage();
    saveCoins(37, storage);
    expect(loadCoins(storage)).toBe(37);
  });

  it('empieza sin monedas si no hay datos', () => {
    expect(loadCoins(createStorage())).toBe(0);
  });
});

describe('hangar de avionetas', () => {
  it('desbloquea y selecciona por defecto Aero Classic', () => {
    const hangar = normalizeHangar(null);
    expect(hangar.selectedPlane).toBe('aero_classic');
    expect(hangar.unlockedPlanes).toEqual(['aero_classic']);
  });

  it('permite comprar y seleccionar una avioneta nueva con monedas suficientes', () => {
    const initial = normalizeHangar(null);
    const failRes = unlockPlane(initial, 80, 'sky_cub');
    expect(failRes.success).toBe(false);

    const okRes = unlockPlane(initial, 200, 'sky_cub');
    expect(okRes.success).toBe(true);
    expect(okRes.wallet).toBe(100);
    expect(okRes.hangar.selectedPlane).toBe('sky_cub');
    expect(okRes.hangar.unlockedPlanes).toContain('sky_cub');

    const switched = selectPlane(okRes.hangar, 'aero_classic');
    expect(switched.selectedPlane).toBe('aero_classic');
  });

  it('guarda y recupera el estado del hangar en storage', () => {
    const storage = createStorage();
    const res = unlockPlane(loadHangar(storage), 500, 'baron_vintage');
    expect(res.success).toBe(true);
    saveHangar(res.hangar, storage);

    const loaded = loadHangar(storage);
    expect(loaded.selectedPlane).toBe('baron_vintage');
    expect(loaded.unlockedPlanes).toContain('baron_vintage');
  });
});

describe('firstUnbeatenLevelId', () => {
  const bestsFor = (ids) =>
    Object.fromEntries(ids.map((id) => [id, LEVELS[id - 1].distanceKm]));

  it('sin progreso elige el nivel 1', () => {
    expect(firstUnbeatenLevelId(LEVELS, { unlocked: 1 }, {})).toBe(1);
  });

  it('elige el primero disponible sin superar', () => {
    expect(
      firstUnbeatenLevelId(LEVELS, { unlocked: 4 }, bestsFor([1, 2, 3]))
    ).toBe(4);
  });

  it('con todos los niveles abiertos ignora el desbloqueo progresivo', () => {
    expect(
      firstUnbeatenLevelId(LEVELS, { unlocked: 1 }, bestsFor([1, 2, 3]), true)
    ).toBe(4);
  });

  it('una marca parcial no cuenta como superado', () => {
    const bests = { ...bestsFor([1]), 2: 100 };
    expect(firstUnbeatenLevelId(LEVELS, { unlocked: 2 }, bests)).toBe(2);
  });

  it('con los 20 superados elige el 20', () => {
    const all = bestsFor(LEVELS.map((level) => level.id));
    expect(firstUnbeatenLevelId(LEVELS, { unlocked: 20 }, all)).toBe(20);
  });
});

describe('deriveProgress (migración desde niveles abiertos)', () => {
  const bestsFor = (ids) =>
    Object.fromEntries(ids.map((id) => [id, LEVELS[id - 1].distanceKm]));

  it('sin datos empieza en el nivel 1', () => {
    expect(deriveProgress(LEVELS, null, {})).toEqual({ unlocked: 1 });
  });

  it('respeta el desbloqueo guardado', () => {
    expect(deriveProgress(LEVELS, { unlocked: 7 }, {})).toEqual({ unlocked: 7 });
  });

  it('niveles completados en orden desbloquean el siguiente', () => {
    expect(
      deriveProgress(LEVELS, { unlocked: 1 }, bestsFor([1, 2, 3]))
    ).toEqual({ unlocked: 4 });
  });

  it('niveles sueltos completados en la época abierta no se pierden', () => {
    expect(
      deriveProgress(LEVELS, { unlocked: 1 }, bestsFor([1, 5]))
    ).toEqual({ unlocked: 6 });
  });

  it('una marca parcial no desbloquea', () => {
    expect(
      deriveProgress(LEVELS, { unlocked: 2 }, { ...bestsFor([1]), 2: 100 })
    ).toEqual({ unlocked: 2 });
  });

  it('con la vuelta completa no pasa del 20', () => {
    const all = bestsFor(LEVELS.map((level) => level.id));
    expect(deriveProgress(LEVELS, { unlocked: 1 }, all)).toEqual({ unlocked: 20 });
  });
});

describe('resetGameProgress', () => {
  it('borra progreso, récords, monedas y hangar, pero no el sonido', () => {
    const storage = createStorage({
      flapy_plane_progress_v1: JSON.stringify({ unlocked: 12 }),
      flapy_plane_bests_v4: JSON.stringify({ 1: 340 }),
      flapy_plane_coins_v1: '900',
      flapy_plane_hangar_v2: JSON.stringify({
        selectedPlane: 'sky_cub',
        unlockedPlanes: ['aero_classic', 'sky_cub']
      }),
      flapy_plane_best_score_v1: '340',
      flapy_plane_bests_v2: '{}',
      flapy_plane_music_v1: 'false',
      flapy_plane_sfx_v1: 'true'
    });

    const fresh = resetGameProgress(storage);

    expect(fresh.progress).toEqual({ unlocked: 1 });
    expect(fresh.bests).toEqual({});
    expect(fresh.coins).toBe(0);
    expect(fresh.hangar.selectedPlane).toBe('aero_classic');
    expect(fresh.hangar.unlockedPlanes).toEqual(['aero_classic']);
    expect(loadProgress(20, storage)).toEqual({ unlocked: 1 });
    expect(loadBests(storage)).toEqual({});
    expect(loadCoins(storage)).toBe(0);
    expect(loadHangar(storage).selectedPlane).toBe('aero_classic');
    expect(storage.entries.flapy_plane_music_v1).toBe('false');
    expect(storage.entries.flapy_plane_sfx_v1).toBe('true');
  });
});
