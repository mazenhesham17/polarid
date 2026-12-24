import type { Crop } from '../types';

type Size = { width: number; height: number };

export const MAX_ZOOM = 4;
/** The largest square from the middle of the photo. */
export const CENTERED: Crop = { x: 0.5, y: 0.5, zoom: 1 };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** The square part of the image that shows in the frame, in image pixels. */
export function cropRect(image: Size, crop: Crop) {
  const side = Math.min(image.width, image.height) / crop.zoom;
  return {
    x: crop.x * image.width - side / 2,
    y: crop.y * image.height - side / 2,
    width: side,
    height: side,
  };
}

/** Keeps the frame filled: no zooming out past the photo, no moving off its edge. */
export function limitCrop(image: Size, crop: Crop): Crop {
  const zoom = clamp(crop.zoom, 1, MAX_ZOOM);
  const side = Math.min(image.width, image.height) / zoom;
  const halfX = side / image.width / 2;
  const halfY = side / image.height / 2;
  return { x: clamp(crop.x, halfX, 1 - halfX), y: clamp(crop.y, halfY, 1 - halfY), zoom };
}

/** Drags the photo by a share of the frame's size: 0.5 moves it half a frame. */
export function panCrop(image: Size, crop: Crop, right: number, down: number): Crop {
  const side = Math.min(image.width, image.height) / crop.zoom;
  return limitCrop(image, {
    ...crop,
    x: crop.x - (right * side) / image.width,
    y: crop.y - (down * side) / image.height,
  });
}

/** Fills a square canvas with the part of the photo that shows in the frame. */
export function drawCropped(canvas: HTMLCanvasElement, image: HTMLCanvasElement, crop: Crop) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { x, y, width, height } = cropRect(image, crop);
  context.imageSmoothingQuality = 'high';
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, x, y, width, height, 0, 0, canvas.width, canvas.height);
}
