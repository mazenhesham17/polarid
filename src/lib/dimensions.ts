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
export const DEFAULT_BACKGROUND = '#D1D1D1';
