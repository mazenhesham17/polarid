/** All sizes are in story coordinates. */
export const STORY = { width: 1080, height: 1920 } as const;

export const PHOTO_CARD = {
  width: 272,
  height: 328,
  radius: 6,
  inset: 20,
  photo: 232,
} as const;

export const TEXT_CARD = {
  width: 608,
  height: 720,
  x: 540,
  y: 960,
  rotation: -4,
  inset: 36,
  areaWidth: 536,
  areaHeight: 512,
} as const;

export const MAX_PHOTOS = 30;

export const BACKGROUNDS = [
  { name: 'Gray', color: '#D1D1D1' },
  { name: 'Cream', color: '#EFE4D2' },
  { name: 'Blush', color: '#E3C5BF' },
  { name: 'Sage', color: '#B9C4B1' },
  { name: 'Sky', color: '#B5C7D3' },
  { name: 'Charcoal', color: '#3A3A3A' },
] as const;
export const DEFAULT_BACKGROUND = BACKGROUNDS[0].color;
