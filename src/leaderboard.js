import { levelDistanceKm } from './distance.js';
import { normalizeBests } from './progress.js';

// Puntuación de la tabla de clasificación: kilómetros reales de avance en la
// campaña. Cada nivel aporta su mejor distancia, con tope en la distancia
// del nivel, así que repetir un nivel no suma salvo que mejores tu marca.
// El máximo es la vuelta al mundo completa (39.320 km con los 20 niveles).
export function campaignScore(bests, levels) {
  const safeBests = normalizeBests(bests);
  const safeLevels = Array.isArray(levels) ? levels : [];

  let km = 0;
  let totalKm = 0;
  for (const level of safeLevels) {
    const targetKm = levelDistanceKm(level);
    totalKm += targetKm;
    km += Math.min(safeBests[level.id] || 0, targetKm);
  }

  return {
    km: Math.floor(km),
    totalKm: Math.floor(totalKm),
    percent: totalKm > 0 ? (km / totalKm) * 100 : 0
  };
}

export function formatKm(km) {
  const safeKm = Number.isFinite(km) ? Math.max(0, Math.floor(km)) : 0;
  return safeKm.toLocaleString('en-US');
}

// En Android esto enviará la puntuación a Google Play Games Services
// (tabla de clasificación de km de campaña). En web no hay tabla online,
// así que de momento no hace nada y devuelve false.
export async function submitCampaignScore(km) {
  void km;
  return false;
}
