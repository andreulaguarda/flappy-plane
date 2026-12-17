import { describe, it, expect } from 'vitest';
import { loadSoundSettings } from './audio.js';

function createStorage(entries = {}) {
  return {
    getItem(key) {
      return entries[key] ?? null;
    }
  };
}

describe('loadSoundSettings', () => {
  it('sin datos previos, música y efectos activados', () => {
    expect(loadSoundSettings(createStorage())).toEqual({
      musicEnabled: true,
      sfxEnabled: true
    });
  });

  it('migra el mute global antiguo a ambos interruptores', () => {
    expect(
      loadSoundSettings(createStorage({ flapy_plane_mute_v1: 'true' }))
    ).toEqual({ musicEnabled: false, sfxEnabled: false });
    expect(
      loadSoundSettings(createStorage({ flapy_plane_mute_v1: 'false' }))
    ).toEqual({ musicEnabled: true, sfxEnabled: true });
  });

  it('las preferencias separadas mandan sobre el mute antiguo', () => {
    expect(
      loadSoundSettings(
        createStorage({
          flapy_plane_mute_v1: 'true',
          flapy_plane_music_v1: 'true',
          flapy_plane_sfx_v1: 'false'
        })
      )
    ).toEqual({ musicEnabled: true, sfxEnabled: false });
  });

  it('cada interruptor puede ir por su lado', () => {
    expect(
      loadSoundSettings(createStorage({ flapy_plane_music_v1: 'false' }))
    ).toEqual({ musicEnabled: false, sfxEnabled: true });
    expect(
      loadSoundSettings(createStorage({ flapy_plane_sfx_v1: 'false' }))
    ).toEqual({ musicEnabled: true, sfxEnabled: false });
  });
});
