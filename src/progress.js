import {
  STORAGE_BESTS_KEY,
  STORAGE_COINS_KEY,
  STORAGE_HANGAR_KEY,
  STORAGE_LEGACY_BESTS_KEY,
  STORAGE_LEGACY_BEST_KEY,
  STORAGE_PROGRESS_KEY
} from './config.js';
import {
  PLANES,
  DEFAULT_PLANE_ID,
  getPlaneConfig
} from './planes.js';
import { levelDistanceKm } from './distance.js';

export function normalizeProgress(data, maxLevel) {
  const unlocked = Number.isFinite(data?.unlocked) ? Math.floor(data.unlocked) : 1;
  return { unlocked: Math.min(maxLevel, Math.max(1, unlocked)) };
}

export function normalizeBests(data) {
  const bests = {};
  if (!data || typeof data !== 'object') return bests;
  for (const [key, value] of Object.entries(data)) {
    const levelId = Number(key);
    const score = Number(value);
    if (Number.isInteger(levelId) && levelId > 0 && Number.isFinite(score) && score > 0) {
      bests[levelId] = Math.floor(score);
    }
  }
  return bests;
}

export function unlockNextLevel(progress, levelId, maxLevel) {
  const current = normalizeProgress(progress, maxLevel);
  return { unlocked: Math.min(maxLevel, Math.max(current.unlocked, levelId + 1)) };
}

// Progreso coherente con el desbloqueo progresivo, también para quien
// jugó cuando todos los niveles estaban abiertos: se respeta lo guardado
// y, si completó niveles sueltos, queda desbloqueado hasta el siguiente
// al nivel completado más alto (sin perder récords de niveles que aún
// queden por detrás).
export function deriveProgress(levels, progress, bests) {
  const sorted = [...(levels || [])].sort((a, b) => a.id - b.id);
  const maxLevel = Math.max(1, sorted.length);
  const stored = normalizeProgress(progress, maxLevel).unlocked;
  const safeBests = normalizeBests(bests);
  let highestCompleted = 0;
  for (const level of sorted) {
    if ((safeBests[level.id] || 0) >= levelDistanceKm(level)) {
      highestCompleted = Math.max(highestCompleted, level.id);
    }
  }
  return {
    unlocked: Math.min(maxLevel, Math.max(stored, highestCompleted + 1, 1))
  };
}

// Reseteo total: deja el juego como recién instalado (sin progreso,
// récords, monedas ni aviones comprados). Las preferencias de sonido
// no se tocan. Devuelve el estado inicial para aplicarlo en memoria.
export function resetGameProgress(storage = globalThis.localStorage) {
  const keys = [
    STORAGE_PROGRESS_KEY,
    STORAGE_BESTS_KEY,
    STORAGE_COINS_KEY,
    STORAGE_HANGAR_KEY,
    STORAGE_LEGACY_BEST_KEY,
    STORAGE_LEGACY_BESTS_KEY
  ];
  for (const key of keys) {
    try {
      storage?.removeItem(key);
    } catch {
      // Sin almacenamiento disponible no hay nada que borrar.
    }
  }
  return {
    progress: { unlocked: 1 },
    bests: {},
    coins: 0,
    hangar: normalizeHangar(null)
  };
}

export function updateBests(bests, levelId, score) {
  const current = normalizeBests(bests);
  const previous = current[levelId] || 0;
  if (score > previous) {
    current[levelId] = Math.floor(score);
  }
  return current;
}

function safeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function readItem(storage, key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function writeItem(storage, key, value) {
  try {
    storage?.setItem(key, value);
  } catch {
    // Almacenamiento no disponible (modo privado, cuota llena...): el juego sigue sin guardar.
  }
}

export function loadProgress(maxLevel, storage = globalThis.localStorage) {
  return normalizeProgress(safeParse(readItem(storage, STORAGE_PROGRESS_KEY), null), maxLevel);
}

export function saveProgress(progress, storage = globalThis.localStorage) {
  writeItem(storage, STORAGE_PROGRESS_KEY, JSON.stringify(progress));
}

export function loadBests(storage = globalThis.localStorage) {
  const raw = readItem(storage, STORAGE_BESTS_KEY);
  return raw ? normalizeBests(safeParse(raw, {})) : {};
}

export function saveBests(bests, storage = globalThis.localStorage) {
  writeItem(storage, STORAGE_BESTS_KEY, JSON.stringify(bests));
}

export function normalizeCoins(value) {
  const coins = Number(value);
  if (!Number.isFinite(coins) || coins <= 0) return 0;
  return Math.floor(coins);
}

export function loadCoins(storage = globalThis.localStorage) {
  return normalizeCoins(readItem(storage, STORAGE_COINS_KEY));
}

export function saveCoins(coins, storage = globalThis.localStorage) {
  writeItem(storage, STORAGE_COINS_KEY, String(normalizeCoins(coins)));
}

export function normalizeHangar(data) {
  const validIds = new Set(PLANES.map((p) => p.id));
  const rawUnlocked = Array.isArray(data?.unlockedPlanes) ? data.unlockedPlanes : [];
  const unlockedSet = new Set([DEFAULT_PLANE_ID]);
  for (const id of rawUnlocked) {
    if (validIds.has(id)) unlockedSet.add(id);
  }

  const unlockedPlanes = Array.from(unlockedSet);
  const selectedPlane = unlockedSet.has(data?.selectedPlane)
    ? data.selectedPlane
    : DEFAULT_PLANE_ID;

  return {
    selectedPlane,
    unlockedPlanes
  };
}

export function loadHangar(storage = globalThis.localStorage) {
  return normalizeHangar(safeParse(readItem(storage, STORAGE_HANGAR_KEY), null));
}

export function saveHangar(hangar, storage = globalThis.localStorage) {
  writeItem(storage, STORAGE_HANGAR_KEY, JSON.stringify(normalizeHangar(hangar)));
}

export function selectPlane(hangar, planeId) {
  const current = normalizeHangar(hangar);
  if (!current.unlockedPlanes.includes(planeId)) return current;
  return {
    ...current,
    selectedPlane: planeId
  };
}

export function unlockPlane(hangar, wallet, planeId) {
  const current = normalizeHangar(hangar);
  const safeWallet = normalizeCoins(wallet);
  const plane = getPlaneConfig(planeId);

  if (!plane || current.unlockedPlanes.includes(plane.id)) {
    return { success: false, hangar: current, wallet: safeWallet };
  }
  if (safeWallet < plane.unlockCost) {
    return { success: false, hangar: current, wallet: safeWallet };
  }

  const nextHangar = {
    ...current,
    selectedPlane: plane.id,
    unlockedPlanes: [...current.unlockedPlanes, plane.id]
  };
  return {
    success: true,
    hangar: nextHangar,
    wallet: safeWallet - plane.unlockCost
  };
}

// Primer nivel disponible que aún no se ha superado: es el que PLAY
// deja seleccionado al abrir el mapa. Si están todos superados, el último.
export function firstUnbeatenLevelId(levels, progress, bests, unlockAll = false) {
  const sorted = [...(levels || [])].sort((a, b) => a.id - b.id);
  if (sorted.length === 0) return 1;
  const unlockedUpTo = normalizeProgress(progress, sorted.length).unlocked;
  const safeBests = normalizeBests(bests);
  const isCompleted = (level) => (safeBests[level.id] || 0) >= levelDistanceKm(level);
  const isAvailable = (level) => unlockAll || level.id <= unlockedUpTo;

  const first = sorted.find((level) => isAvailable(level) && !isCompleted(level));
  if (first) return first.id;
  if (sorted.every(isCompleted)) return sorted[sorted.length - 1].id;
  // Datos inconsistentes (sin superar pero bloqueado): el disponible más alto.
  const available = sorted.filter(isAvailable);
  return available.length ? available[available.length - 1].id : sorted[0].id;
}
