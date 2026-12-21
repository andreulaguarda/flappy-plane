// Duración de nivel en escala logarítmica (21 dic 2026): los km son los
// reales de cada ruta, pero el tiempo se comprime para que ningún nivel
// sea eterno. Anclajes: el tramo más corto (340 km) dura 10 s y el más
// largo (4150 km) 60 s; entre medias crece con el logaritmo de la
// distancia, así el orden se mantiene sin proporcionalidad real.
export const MIN_LEVEL_KM = 340;
export const MIN_LEVEL_DURATION_SEC = 10;
export const MAX_LEVEL_KM = 4150;
export const MAX_LEVEL_DURATION_SEC = 60;

export function formatDistance(km) {
  const safeKm = Number.isFinite(km) ? Math.max(0, km) : 0;
  return `${Math.floor(safeKm)} km`;
}

export function levelDistanceKm(level) {
  const km = Number(level?.distanceKm);
  return Number.isFinite(km) && km > 0 ? km : 0;
}

// Alias de compatibilidad: toda la campaña trabaja exclusivamente en kilómetros reales
export function levelDistanceM(level) {
  return levelDistanceKm(level);
}

export function levelDurationSec(level) {
  const km = levelDistanceKm(level);
  if (!(km > MIN_LEVEL_KM)) return MIN_LEVEL_DURATION_SEC;
  const ratio = Math.log(km / MIN_LEVEL_KM) / Math.log(MAX_LEVEL_KM / MIN_LEVEL_KM);
  const duration =
    MIN_LEVEL_DURATION_SEC + (MAX_LEVEL_DURATION_SEC - MIN_LEVEL_DURATION_SEC) * ratio;
  return Math.min(MAX_LEVEL_DURATION_SEC, Math.max(MIN_LEVEL_DURATION_SEC, duration));
}

// --- Contador de km sincronizado con el movimiento ---
// Los km corren mientras haya movimiento (despegue rodando en pista, vuelo
// y aterrizaje hasta parar), a un ritmo proporcional a la velocidad real de
// scroll de cada fase. Para que el total al parar sea exactamente los km
// del nivel, la tasa km/unidad-de-scroll se calibra con las unidades que
// recorre el mundo en cada fase (integrales de los perfiles de velocidad).

// Unidades de scroll durante el despegue: la velocidad pasa del factor
// inicial a la velocidad de crucero con una rampa easeOut.
export function takeoffScrollUnits({ speedStart, duration, speedStartFactor, speedRamp }) {
  const rampAvgFactor = speedStartFactor + (1 - speedStartFactor) * (2 / 3);
  return duration * speedStart * (speedRamp * rampAvgFactor + (1 - speedRamp));
}

// Unidades de scroll durante el aterrizaje: frena hasta el factor de
// contacto con smoothstep y luego rueda hasta parar.
export function landingScrollUnits({ startSpeed, duration, touchdownAt, speedAtTouchdown }) {
  const bracket =
    (touchdownAt * (1 + speedAtTouchdown)) / 2 +
    ((1 - touchdownAt) * speedAtTouchdown) / 2;
  return duration * startSpeed * bracket;
}

function smoothstepIntegral(u) {
  const x = Math.min(1, Math.max(0, u));
  return x ** 3 - 0.5 * x ** 4;
}

// Fracción de la distancia de aterrizaje recorrida en el instante t (0..1),
// siguiendo el perfil de frenado: al principio corre más, al parar llega a 1.
export function landingDistanceFraction(t, { touchdownAt, speedAtTouchdown }) {
  const clamped = Math.min(1, Math.max(0, t));
  const total =
    (touchdownAt * (1 + speedAtTouchdown)) / 2 +
    ((1 - touchdownAt) * speedAtTouchdown) / 2;
  let travelled;
  if (clamped <= touchdownAt) {
    const u = touchdownAt > 0 ? clamped / touchdownAt : 1;
    travelled = touchdownAt * (u - (1 - speedAtTouchdown) * smoothstepIntegral(u));
  } else {
    const v = (clamped - touchdownAt) / (1 - touchdownAt);
    travelled =
      (touchdownAt * (1 + speedAtTouchdown)) / 2 +
      (1 - touchdownAt) * speedAtTouchdown * (v - smoothstepIntegral(v));
  }
  return total > 0 ? travelled / total : 1;
}

// Tasa de km por unidad de scroll para un nivel, calibrada para que el
// contador llegue justo a los km del nivel cuando el avión para.
export function routeKmPerScrollUnit(level, {
  planeAnchorX,
  takeoffUnits,
  landingUnits,
  approachUnits,
  firstObstacleX = 16,
  obstacleHalfWidth = 1.15,
  runwayClearance = 8
}) {
  const targetKm = levelDistanceKm(level);
  const interval = level.spawnIntervalDist || 0;
  const count = Math.max(1, level.obstacleCount || 1);
  // Scroll hasta pasar la última columna, más el tramo hasta que la pista
  // queda libre (la última columna sale por detrás del avión).
  const playingUnits =
    firstObstacleX - planeAnchorX + obstacleHalfWidth + (count - 1) * interval;
  const clearUnits = Math.max(0, runwayClearance - obstacleHalfWidth);
  const totalUnits = takeoffUnits + playingUnits + clearUnits + approachUnits + landingUnits;
  return totalUnits > 0 ? targetKm / totalUnits : 0;
}
