import { describe, expect, it } from 'vitest';
import { CENTERED, cropRect, limitCrop, MAX_ZOOM, panCrop } from './crop';

const portrait = { width: 600, height: 800 };
const landscape = { width: 800, height: 600 };

describe('cropRect', () => {
  it('starts with the largest square from the middle', () => {
    expect(cropRect(portrait, CENTERED)).toEqual({ x: 0, y: 100, width: 600, height: 600 });
    expect(cropRect(landscape, CENTERED)).toEqual({ x: 100, y: 0, width: 600, height: 600 });
  });

  it('shows a smaller part when zoomed in', () => {
    const rect = cropRect(portrait, { x: 0.5, y: 0.5, zoom: 2 });
    expect(rect).toEqual({ x: 150, y: 250, width: 300, height: 300 });
  });
});

describe('panCrop', () => {
  it('moves the photo with the finger', () => {
    // Dragging down a tenth of the frame shows a part 60 px higher up.
    expect(cropRect(portrait, panCrop(portrait, CENTERED, 0, 0.1)).y).toBeCloseTo(40);
  });

  it('only moves along the long side until zoomed in', () => {
    expect(panCrop(portrait, CENTERED, 0.3, 0).x).toBe(0.5);
    expect(panCrop(portrait, { ...CENTERED, zoom: 2 }, 0.3, 0).x).toBeLessThan(0.5);
  });
});

describe('limitCrop', () => {
  it('always keeps the frame filled', () => {
    for (const image of [portrait, landscape, { width: 500, height: 500 }]) {
      for (const zoom of [0.2, 1, 1.7, 9]) {
        for (const x of [-3, 0, 0.4, 1, 5]) {
          for (const y of [-3, 0, 0.6, 1, 5]) {
            const limited = limitCrop(image, { x, y, zoom });
            const rect = cropRect(image, limited);
            expect(limited.zoom).toBeGreaterThanOrEqual(1);
            expect(limited.zoom).toBeLessThanOrEqual(MAX_ZOOM);
            expect(rect.x).toBeGreaterThanOrEqual(-1e-6);
            expect(rect.y).toBeGreaterThanOrEqual(-1e-6);
            expect(rect.x + rect.width).toBeLessThanOrEqual(image.width + 1e-6);
            expect(rect.y + rect.height).toBeLessThanOrEqual(image.height + 1e-6);
          }
        }
      }
    }
  });
});
