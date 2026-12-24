import { PHOTO_CARD, TEXT_CARD } from './dimensions';

export type Point = { x: number; y: number };
export type Card = Point & { width: number; height: number; rotation: number };

/** Corners of a rotated card, in clockwise order on screen. */
export function corners({ x, y, width, height, rotation }: Card): Point[] {
  const angle = (rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([sx, sy]) => {
    const dx = (sx * width) / 2;
    const dy = (sy * height) / 2;
    return { x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos };
  });
}

/** Positive when p is on the inner side of the clockwise edge a -> b. */
const side = (a: Point, b: Point, p: Point) =>
  (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);

export function overlapArea(a: Card, b: Card): number {
  let polygon = corners(a);
  const clip = corners(b);
  for (let i = 0; i < clip.length; i++) {
    const from = clip[i];
    const to = clip[(i + 1) % clip.length];
    polygon = polygon.flatMap((p, j) => {
      const q = polygon[(j + 1) % polygon.length];
      const dp = side(from, to, p);
      const dq = side(from, to, q);
      const out = dp >= 0 ? [p] : [];
      if (dp >= 0 !== dq >= 0) {
        const t = dp / (dp - dq);
        out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
      }
      return out;
    });
  }
  const doubled = polygon.reduce((sum, p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    return sum + p.x * q.y - q.x * p.y;
  }, 0);
  return Math.abs(doubled) / 2;
}

/** Share (0-1) of a photo card that the center text card leaves uncovered. */
export function clearOfTextCard(card: { x: number; y: number; rotation: number; scale: number }) {
  const width = PHOTO_CARD.width * card.scale;
  const height = PHOTO_CARD.height * card.scale;
  return 1 - overlapArea({ ...card, width, height }, TEXT_CARD) / (width * height);
}
