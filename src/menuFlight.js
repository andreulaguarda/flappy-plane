// Vuelo decorativo del menú principal: el avión equipado vuela entre el
// título y los botones, sin obstáculos, con el mundo pasando por debajo.
// Funciones puras para poder testear la ondulación y los tamaños.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Altura aproximada del modelo del avión en unidades del mundo.
const PLANE_MODEL_HEIGHT = 1.55;

// Pose en un instante dado: ondulación vertical suave con dos senos
// desfasados (no mecánica), cabeceo siguiendo la subida/bajada, ligero
// balanceo y guiñada, y una deriva horizontal pequeña.
export function menuFlightPose(time, amplitude = 0.45, reducedMotion = false) {
  const t = Number.isFinite(time) ? time : 0;
  const calm = reducedMotion ? 0.25 : 1;
  const amp = Math.max(0, amplitude) * calm;

  const y =
    (amp * (Math.sin(t * 1.05) + 0.35 * Math.sin(t * 2.3 + 1.7))) / 1.35;
  const velY =
    (amp * (1.05 * Math.cos(t * 1.05) + 0.805 * Math.cos(t * 2.3 + 1.7))) /
    1.35;

  return {
    x: Math.sin(t * 0.45 + 0.8) * 0.3 * calm,
    y,
    // rotation.z: morro arriba al subir, abajo al bajar.
    pitch: clamp(velY * 0.22, -0.16, 0.16),
    // rotation.x: balanceo de alas.
    roll: (Math.sin(t * 0.7 + 1.3) * 0.07 + Math.sin(t * 1.7) * 0.02) * calm,
    // rotation.y: guiñada leve.
    yaw: Math.sin(t * 0.5 + 0.4) * 0.05 * calm
  };
}

// Amplitud de la ondulación en unidades del mundo, según el hueco libre
// entre el título y los botones (en píxeles) para no tapar ninguno.
export function menuFlightAmplitude(gapPx, pxPerUnit) {
  if (!(gapPx > 0) || !(pxPerUnit > 0)) return 0.3;
  return clamp(gapPx * 0.13, 6, 18) / pxPerUnit;
}

// Escala del avión en el menú: protagonista en pantallas altas, contenida
// en pantallas bajas donde el hueco es pequeño. displayScale es el ajuste
// propio de cada avión para que todos se vean parecidos de tamaño.
export function menuFlightScale(gapPx, pxPerUnit, displayScale = 1) {
  if (!(gapPx > 0) || !(pxPerUnit > 0)) return 1.4;
  const targetHeightPx = clamp(gapPx * 0.6, 34, 104);
  const scale = targetHeightPx / (PLANE_MODEL_HEIGHT * pxPerUnit);
  return clamp(scale, 0.95, 1.85) * (displayScale || 1);
}
