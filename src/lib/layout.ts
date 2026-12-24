import type { Placement } from '../types';
import { MAX_PHOTOS, PHOTO_CARD, STORY, TEXT_CARD } from './dimensions';
import { clearOfTextCard, type Point } from './geometry';
import { createRandom } from './random';

export const MAX_OFFSET = 25;
export const MAX_ROTATION = 12;
export const MIN_CLEAR = 0.6;
/** Covers rotations that fall between the ones worstClear samples. */
const CLEAR_MARGIN = 0.01;
const MAX_SCALE = 3.4;

/**
 * The grid is a little larger than the canvas so that edge cards bleed off it.
 * At scale 1 it holds 5 columns x 7 rows, 236 px and 280 px apart.
 */
const GRID = { left: -50, top: -20, width: 5 * 236, height: 7 * 280 };
/** With text, two grid rows sit above the center card, three beside it and two below. */
const BAND = 2 * 280;
const MIDDLE = 3 * 280;
/** Slots left once the center card has claimed its nine. */
const TEXT_SLOTS = 26;
/** How far a card may hang off the canvas before its offset and rotation. */
const BLEED = 70;

const CENTER = { x: STORY.width / 2, y: STORY.height / 2 };

type Slots = { scale: number; slots: Point[] };

/**
 * Pure: the same photo ids, seed and hasText always give the same placements.
 * The array order is the stacking order, last on top.
 */
export function createLayout(
  photoIds: readonly string[],
  seed: number,
  hasText: boolean,
): Placement[] {
  if (photoIds.length === 0) return [];
  if (photoIds.length > MAX_PHOTOS) {
    throw new RangeError(`A story holds at most ${MAX_PHOTOS} photos`);
  }

  const random = createRandom(seed);
  const extraCount = hasText ? Math.max(0, photoIds.length - TEXT_SLOTS) : 0;
  const { scale, slots } = findSlots(photoIds.length - extraCount, hasText);

  // Uneven splits put the larger half on top; turn the grid around half the time.
  // A lone photo stays above the text, which then covers its lower part, not its top.
  const flip = random.next() < 0.5 && photoIds.length > 1;
  const base = flip ? slots.map(({ x, y }) => ({ x: 2 * CENTER.x - x, y: 2 * CENTER.y - y })) : slots;

  // Slots are listed bottom of the pile first. Extras lie across four neighbors
  // that leave no gap between them, so they must be on top to be seen at all.
  const pile = [
    ...random.shuffle(base),
    ...random.shuffle(betweenSlots()).slice(0, extraCount),
  ];

  const ids = random.shuffle(photoIds);
  return pile.map((slot, i) => ({
    photoId: ids[i],
    x: slot.x + random.between(-MAX_OFFSET, MAX_OFFSET),
    y: slot.y + random.between(-MAX_OFFSET, MAX_OFFSET),
    rotation: random.between(-MAX_ROTATION, MAX_ROTATION),
    scale,
  }));
}

/** Spots for photos 27-30 with text: midway between four slots, near the corners. */
function betweenSlots(): Point[] {
  const x = GRID.left + 236;
  const y = GRID.top + 280;
  return [
    { x, y },
    { x: STORY.width - x, y },
    { x, y: STORY.height - y },
    { x: STORY.width - x, y: STORY.height - y },
  ];
}

const cache = new Map<string, Slots>();

/** Tries every sensible arrangement and card scale, and keeps the fullest-looking one. */
function findSlots(count: number, hasText: boolean): Slots {
  const key = `${count}:${hasText}`;
  const cached = cache.get(key);
  if (cached) return cached;

  let best: Slots | undefined;
  let bestScore = -Infinity;
  // The scale at which this many cards are as dense as the full grid at scale 1.
  const sameDensity = Math.sqrt((hasText ? TEXT_SLOTS : 35) / count);
  const minScale = Math.min(MAX_SCALE, sameDensity * 0.7);
  const maxScale = hasText && count === TEXT_SLOTS ? 1 : Math.min(MAX_SCALE, sameDensity * 1.4);
  for (let step = Math.max(10, Math.ceil(minScale * 10)); step <= maxScale * 10; step++) {
    const scale = step / 10;
    const options = hasText ? ringArrangements(count, scale) : fullArrangements(count, scale);
    for (const slots of options) {
      const score = fullness(slots, scale, hasText);
      if (score > bestScore) {
        bestScore = score;
        best = { scale, slots };
      }
    }
  }
  if (!best) throw new Error(`No arrangement for ${count} photos`);
  cache.set(key, best);
  return best;
}

/** No text: rows over the whole canvas. */
function fullArrangements(count: number, scale: number): Point[][] {
  return range(Math.min(7, count))
    .map((i) => rows(count, i + 1, GRID.top, GRID.height))
    .map((slots) => slots.map((slot) => keepOnCanvas(slot, scale)));
}

/** Text: rows above and below the center card, and pairs on either side of it. */
function ringArrangements(count: number, scale: number): Point[][] {
  const arrangements: Point[][] = [];
  for (let pairs = 0; pairs <= 3 && pairs * 2 <= count; pairs++) {
    const above = Math.ceil((count - pairs * 2) / 2);
    const below = count - pairs * 2 - above;
    const sides = range(pairs).flatMap((i) => {
      const y = GRID.top + BAND + ((i + 0.5) * MIDDLE) / pairs;
      const x = GRID.left + 236 / 2;
      return [
        { x, y },
        { x: STORY.width - x, y },
      ];
    });
    for (const rowsAbove of [1, 2]) {
      for (const rowsBelow of [1, 2]) {
        if (rowsAbove > Math.max(1, above) || rowsBelow > Math.max(1, below)) continue;
        const bands = [
          ...rows(above, rowsAbove, GRID.top, BAND),
          ...rows(below, rowsBelow, GRID.top + BAND + MIDDLE, BAND),
        ];
        arrangements.push([
          ...sides.map((slot) => moveClear(keepOnCanvas(slot, scale), scale, 'x')),
          ...bands.map((slot) => moveClear(keepOnCanvas(slot, scale), scale, 'y')),
        ]);
      }
    }
  }
  return arrangements;
}

/** Spreads count slots over rowCount rows as evenly as possible. */
function rows(count: number, rowCount: number, top: number, height: number): Point[] {
  return range(rowCount).flatMap((row) => {
    const inRow =
      Math.ceil(((row + 1) * count) / rowCount) - Math.ceil((row * count) / rowCount);
    return range(inRow).map((i) => ({
      x: GRID.left + ((i + 0.5) * GRID.width) / inRow,
      y: top + ((row + 0.5) * height) / rowCount,
    }));
  });
}

function keepOnCanvas({ x, y }: Point, scale: number): Point {
  const minX = Math.min(CENTER.x, (PHOTO_CARD.width * scale) / 2 - BLEED);
  const minY = Math.min(CENTER.y, (PHOTO_CARD.height * scale) / 2 - BLEED);
  return {
    x: Math.min(Math.max(x, minX), STORY.width - minX),
    y: Math.min(Math.max(y, minY), STORY.height - minY),
  };
}

/**
 * Moves a slot away from the center card until any offset and rotation it may
 * get later still leaves enough of the photo clear.
 */
function moveClear(slot: Point, scale: number, axis: 'x' | 'y'): Point {
  const moved = { ...slot };
  const away = Math.sign(slot[axis] - CENTER[axis]) || -1;
  while (worstClear(moved, scale) < MIN_CLEAR + CLEAR_MARGIN) moved[axis] += away * 5;
  return moved;
}

function worstClear(slot: Point, scale: number): number {
  const x = slot.x + Math.sign(TEXT_CARD.x - slot.x) * MAX_OFFSET;
  const y = slot.y + Math.sign(TEXT_CARD.y - slot.y) * MAX_OFFSET;
  const rotations = range(7).map((i) => (i / 3 - 1) * MAX_ROTATION);
  return Math.min(...rotations.map((rotation) => clearOfTextCard({ x, y, rotation, scale })));
}

const CELL = 40;
const COVERAGE_WEIGHT = 2.5;
const BURIED_WEIGHT = 3;
/** Share of a photo card that should show even if it ends up at the bottom of the pile. */
const GOOD_SHARE = 0.35;

/**
 * Rewards covering the canvas, and cards that are seen rather than buried under
 * each other or cut off by the edge. Checked on a coarse grid of sample points.
 */
function fullness(slots: Point[], scale: number, hasText: boolean): number {
  const halfWidth = (PHOTO_CARD.width * scale) / 2;
  const halfHeight = (PHOTO_CARD.height * scale) / 2;
  const cardCells = (4 * halfWidth * halfHeight) / (CELL * CELL);
  const ownCells = slots.map(() => 0); // cells that no other card reaches
  let open = 0;
  let covered = 0;
  for (let y = CELL / 2; y < STORY.height; y += CELL) {
    for (let x = CELL / 2; x < STORY.width; x += CELL) {
      const underText =
        hasText &&
        Math.abs(x - TEXT_CARD.x) < TEXT_CARD.width / 2 &&
        Math.abs(y - TEXT_CARD.y) < TEXT_CARD.height / 2;
      if (underText) continue;
      open++;
      let hits = 0;
      let last = 0;
      slots.forEach((slot, i) => {
        if (Math.abs(x - slot.x) < halfWidth && Math.abs(y - slot.y) < halfHeight) {
          hits++;
          last = i;
        }
      });
      if (hits > 0) covered++;
      if (hits === 1) ownCells[last]++;
    }
  }
  const leastShown = Math.min(...ownCells) / cardCells;
  return (
    (COVERAGE_WEIGHT * covered) / open +
    covered / (slots.length * cardCells) +
    (BURIED_WEIGHT * Math.min(leastShown, GOOD_SHARE)) / GOOD_SHARE
  );
}

const range = (length: number) => Array.from({ length }, (_, i) => i);
