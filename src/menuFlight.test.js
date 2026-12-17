import { describe, expect, it } from 'vitest';
import {
  menuFlightAmplitude,
  menuFlightPose,
  menuFlightScale
} from './menuFlight.js';

describe('menuFlightPose', () => {
  it('ondula dentro de la amplitud y cabecea con la subida', () => {
    for (let t = 0; t < 30; t += 0.1) {
      const pose = menuFlightPose(t, 0.6);
      expect(Math.abs(pose.y)).toBeLessThanOrEqual(0.6);
      expect(Math.abs(pose.pitch)).toBeLessThanOrEqual(0.16);
      expect(Math.abs(pose.roll)).toBeLessThanOrEqual(0.09);
      expect(Math.abs(pose.x)).toBeLessThanOrEqual(0.3);
    }
    // Al principio sube: morro arriba.
    expect(menuFlightPose(0, 0.6).pitch).toBeGreaterThan(0);
    // Y en algún momento baja: morro abajo.
    const pitches = Array.from({ length: 60 }, (_, i) =>
      menuFlightPose(i * 0.2, 0.6).pitch
    );
    expect(Math.min(...pitches)).toBeLessThan(0);
  });

  it('con reduced motion el movimiento es mucho más suave', () => {
    const normal = menuFlightPose(2.4, 0.6, false);
    const calm = menuFlightPose(2.4, 0.6, true);
    expect(Math.abs(calm.y)).toBeLessThan(Math.abs(normal.y));
    expect(Math.abs(calm.roll)).toBeLessThan(Math.abs(normal.roll));
  });
});

describe('menuFlightAmplitude y menuFlightScale', () => {
  it('la amplitud crece con el hueco pero tiene tope', () => {
    expect(menuFlightAmplitude(70, 20)).toBeLessThan(
      menuFlightAmplitude(260, 25)
    );
    expect(menuFlightAmplitude(2000, 25)).toBeCloseTo(18 / 25);
    expect(menuFlightAmplitude(0, 0)).toBe(0.3);
  });

  it('la escala se contiene en huecos pequeños y no se dispara en grandes', () => {
    const small = menuFlightScale(70, 19.4, 1);
    const large = menuFlightScale(265, 24.9, 1);
    expect(small).toBeGreaterThan(0.95);
    expect(small).toBeLessThan(large);
    expect(large).toBeLessThanOrEqual(1.85);
    // El ajuste propio de cada avión se respeta.
    expect(menuFlightScale(265, 24.9, 1.1)).toBeCloseTo(large * 1.1);
    expect(menuFlightScale(0, 0)).toBe(1.4);
  });
});
