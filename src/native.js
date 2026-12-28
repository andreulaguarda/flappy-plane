import { Capacitor } from '@capacitor/core';
import { STATE } from './config.js';

// Qué debe hacer el botón atrás de Android según dónde esté el jugador.
// Función pura para poder testearla sin dispositivo.
export function resolveBackAction({ state, view = 'home', modalOpen = false }) {
  if (modalOpen) return 'close-modal';
  if (state === STATE.PAUSED) return 'resume';
  if (
    state === STATE.TAKEOFF ||
    state === STATE.PLAYING ||
    state === STATE.LANDING
  ) {
    return 'pause';
  }
  if (state === STATE.GAMEOVER || state === STATE.LEVEL_COMPLETE) {
    return 'menu';
  }
  // Menú: mapa/hangar vuelven a la pantalla principal; en la principal
  // el botón atrás sale de la app, como en cualquier juego Android.
  return view !== 'home' ? 'home' : 'exit';
}

// Integración con Android vía Capacitor. En web no hace nada: el plugin
// de App solo se carga dentro de la app nativa.
export async function initNative(game) {
  if (!Capacitor.isNativePlatform()) return false;
  const { App } = await import('@capacitor/app');

  await App.addListener('backButton', () => {
    if (game.handleBackButton() === 'exit') {
      App.exitApp();
    }
  });

  // Al pasar a segundo plano (llamada, botón home, bloquear pantalla)
  // la partida se pausa sola; el audio ya se suspende por
  // visibilitychange en audio.js.
  await App.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) game.pauseForBackground();
  });

  return true;
}
