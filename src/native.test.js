import { describe, expect, it } from 'vitest';
import { STATE } from './config.js';
import { resolveBackAction } from './native.js';

describe('resolveBackAction (botón atrás de Android)', () => {
  it('en partida abre la pausa y en pausa reanuda', () => {
    expect(resolveBackAction({ state: STATE.PLAYING })).toBe('pause');
    expect(resolveBackAction({ state: STATE.TAKEOFF })).toBe('pause');
    expect(resolveBackAction({ state: STATE.LANDING })).toBe('pause');
    expect(resolveBackAction({ state: STATE.PAUSED })).toBe('resume');
  });

  it('con un modal abierto lo cierra antes que nada', () => {
    expect(
      resolveBackAction({ state: STATE.MENU, view: 'home', modalOpen: true })
    ).toBe('close-modal');
  });

  it('tras chocar o completar vuelve al menú principal', () => {
    expect(resolveBackAction({ state: STATE.GAMEOVER })).toBe('menu');
    expect(resolveBackAction({ state: STATE.LEVEL_COMPLETE })).toBe('menu');
  });

  it('en mapa y hangar vuelve a la pantalla principal', () => {
    expect(resolveBackAction({ state: STATE.MENU, view: 'stages' })).toBe('home');
    expect(resolveBackAction({ state: STATE.MENU, view: 'hangar' })).toBe('home');
  });

  it('en la pantalla principal sale de la app', () => {
    expect(resolveBackAction({ state: STATE.MENU, view: 'home' })).toBe('exit');
  });
});
