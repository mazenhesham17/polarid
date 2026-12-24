import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Placement } from '../types';
import { PHOTO_CARD, STORY, TEXT_CARD } from './dimensions';
import { clearOfTextCard, corners, overlapArea, type Point } from './geometry';
import { createLayout } from './layout';

const ids = (count: number) => Array.from({ length: count }, (_, i) => `photo-${i}`);
const COUNTS = Array.from({ length: 30 }, (_, i) => i + 1);
const SEEDS = Array.from({ length: 25 }, (_, i) => i * 7919 + 1);

const everyLayout = (hasText: boolean, check: (layout: Placement[], label: string) => void) => {
  for (const count of COUNTS) {
    for (const seed of SEEDS) {
      check(createLayout(ids(count), seed, hasText), `${count} photos, seed ${seed}`);
    }
  }
};

const outline = (p: Placement) =>
  corners({ ...p, width: PHOTO_CARD.width * p.scale, height: PHOTO_CARD.height * p.scale });

const inside = (polygon: Point[], x: number, y: number) =>
  polygon.every((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0;
  });

/** Samples the finished story: share of canvas covered, and each photo's visible share. */
function survey(layout: Placement[], hasText: boolean) {
  const step = 20;
  const cards = layout.map(outline);
  if (hasText) cards.push(corners(TEXT_CARD));
  const seen = cards.map(() => 0);
  let covered = 0;
  let total = 0;
  for (let y = step / 2; y < STORY.height; y += step) {
    for (let x = step / 2; x < STORY.width; x += step) {
      total++;
      const top = cards.findLastIndex((card) => inside(card, x, y));
      if (top >= 0) {
        covered++;
        seen[top]++;
      }
    }
  }
  return {
    coverage: covered / total,
    visible: layout.map(
      (p, i) => (seen[i] * step * step) / (PHOTO_CARD.width * PHOTO_CARD.height * p.scale ** 2),
    ),
  };
}

afterEach(() => vi.restoreAllMocks());

describe('createLayout', () => {
  it.each([true, false])('is deterministic (text: %s)', (hasText) => {
    for (const count of [1, 5, 12, 26, 30]) {
      expect(createLayout(ids(count), 99, hasText)).toEqual(createLayout(ids(count), 99, hasText));
    }
  });

  it('never calls Math.random', () => {
    const spy = vi.spyOn(Math, 'random');
    createLayout(ids(17), 5, true);
    expect(spy).not.toHaveBeenCalled();
  });

  it('does not modify its input', () => {
    const input = ids(12);
    createLayout(input, 5, true);
    expect(input).toEqual(ids(12));
  });

  it('changes with the seed, including the stacking order', () => {
    const a = createLayout(ids(12), 1, true);
    const b = createLayout(ids(12), 2, true);
    expect(a.map((p) => p.photoId)).not.toEqual(b.map((p) => p.photoId));
  });

  it('returns nothing for no photos and rejects more than 30', () => {
    expect(createLayout([], 1, false)).toEqual([]);
    expect(() => createLayout(ids(31), 1, false)).toThrow(RangeError);
  });

  it.each([true, false])('places every photo exactly once (text: %s)', (hasText) => {
    everyLayout(hasText, (layout, label) => {
      const placed = layout.map((p) => p.photoId).sort();
      expect(placed, label).toEqual(ids(layout.length).sort());
    });
  });

  it.each([true, false])('uses one scale of at least 1, at most 12 degrees (text: %s)', (hasText) => {
    everyLayout(hasText, (layout, label) => {
      for (const p of layout) {
        expect(p.scale, label).toBe(layout[0].scale);
        expect(p.scale, label).toBeGreaterThanOrEqual(1);
        expect(Math.abs(p.rotation), label).toBeLessThanOrEqual(12);
      }
    });
  });

  it.each([true, false])('makes cards larger for fewer photos (text: %s)', (hasText) => {
    const scales = [1, 5, 12, 26].map((n) => createLayout(ids(n), 1, hasText)[0].scale);
    expect(scales).toEqual([...scales].sort((a, b) => b - a));
    expect(new Set(scales).size).toBe(4);
  });

  it('keeps at least 60% of every photo clear of the center card', () => {
    // Close calls are rare, so this checks many more seeds than the other tests.
    for (const count of COUNTS) {
      let least = 1;
      for (let seed = 0; seed < 1000; seed++) {
        for (const p of createLayout(ids(count), seed, true)) {
          least = Math.min(least, clearOfTextCard(p));
        }
      }
      expect(least, `${count} photos`).toBeGreaterThanOrEqual(0.6);
    }
  });

  it('uses the 5 x 7 grid minus nine slots for 26 photos with text', () => {
    const slots = [68, 304, 540, 776, 1012].flatMap((x) =>
      [120, 400, 680, 960, 1240, 1520, 1800]
        .filter((y) => x === 68 || x === 1012 || y < 600 || y > 1320)
        .map((y) => ({ x, y })),
    );
    for (const seed of SEEDS) {
      const layout = createLayout(ids(26), seed, true);
      expect(layout[0].scale).toBe(1);
      const used = layout.map((p) =>
        slots.findIndex((s) => Math.abs(s.x - p.x) <= 25 && Math.abs(s.y - p.y) <= 25),
      );
      expect([...used].sort((a, b) => a - b)).toEqual(slots.map((_, i) => i));
    }
  });

  it('keeps scale 1 for 27-30 photos with text and puts the extras on top', () => {
    for (const count of [27, 28, 29, 30]) {
      const layout = createLayout(ids(count), 4, true);
      expect(layout.every((p) => p.scale === 1)).toBe(true);
      for (const extra of layout.slice(26)) {
        expect(Math.min(Math.abs(extra.x - 186), Math.abs(extra.x - 894))).toBeLessThanOrEqual(25);
        expect(Math.min(Math.abs(extra.y - 260), Math.abs(extra.y - 1660))).toBeLessThanOrEqual(25);
      }
    }
  });

  it.each([true, false])('looks full, with no photo buried (text: %s)', (hasText) => {
    everyLayout(hasText, (layout, label) => {
      const { coverage, visible } = survey(layout, hasText);
      // One or two square-ish cards cannot fill a 9:16 canvas.
      const minimum = layout.length === 1 ? 0.45 : 0.75;
      expect(coverage, label).toBeGreaterThan(minimum);
      // Photos 27-30 with text lie on top of others, which hides those more.
      const doubledUp = hasText && layout.length > 26;
      expect(Math.min(...visible), label).toBeGreaterThan(doubledUp ? 0.08 : 0.15);
    });
  });
});

describe('overlapArea', () => {
  const card = { x: 0, y: 0, width: 10, height: 10, rotation: 0 };

  it('measures full, partial, rotated and missing overlap', () => {
    expect(overlapArea(card, card)).toBeCloseTo(100);
    expect(overlapArea(card, { ...card, x: 5 })).toBeCloseTo(50);
    expect(overlapArea(card, { ...card, x: 20 })).toBe(0);
    // Two squares turned 45 degrees apart share a regular octagon.
    expect(overlapArea(card, { ...card, rotation: 45 })).toBeCloseTo(200 * (Math.SQRT2 - 1));
  });
});
