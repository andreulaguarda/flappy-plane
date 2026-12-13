import { describe, expect, it } from 'vitest';
import {
  STAGE_MAP_POINTS,
  STAGE_MAP_START,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_LANDMASSES,
  WORLD_MAP_ZOOM_WIDTHS,
  WORLD_MAP_WIDTH,
  getStageMapPoint
} from './worldMap.js';

describe('world map stage points', () => {
  it('has one destination marker for each of the 20 stages', () => {
    expect(STAGE_MAP_POINTS).toHaveLength(20);
    expect(STAGE_MAP_POINTS.map((point) => point.levelId)).toEqual(
      Array.from({ length: 20 }, (_, index) => index + 1)
    );
  });

  it('keeps every marker inside the map', () => {
    for (const point of [STAGE_MAP_START, ...STAGE_MAP_POINTS]) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(WORLD_MAP_WIDTH);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(WORLD_MAP_HEIGHT);
    }
  });

  it('marks the Pacific crossing as wrapping around the map', () => {
    expect(getStageMapPoint(12)).toMatchObject({
      city: 'Midway Islands',
      wrapsMap: true
    });
    expect(getStageMapPoint(20).city).toBe('London');
    expect(getStageMapPoint(99)).toBeNull();
  });

  it('offers zoom steps up to a close regional view', () => {
    expect(WORLD_MAP_ZOOM_WIDTHS.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...WORLD_MAP_ZOOM_WIDTHS)).toBeGreaterThanOrEqual(3000);
  });

  it('provides landmasses for the illustrated map', () => {
    expect(WORLD_MAP_LANDMASSES.length).toBeGreaterThanOrEqual(2);
    expect(WORLD_MAP_LANDMASSES.every((land) => land.d.startsWith('M'))).toBe(true);
  });
});
