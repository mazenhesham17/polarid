import type { Photo } from '../types';
import { CENTERED } from './crop';

const MAX_SHORT_SIDE = 600;
const MAX_ASPECT = 3;
let nextId = 1;

/** Decodes one file into an upright, downscaled canvas. Rejects if it cannot be read. */
async function importPhoto(file: File): Promise<Photo> {
  const url = URL.createObjectURL(file);
  const original = new Image();
  try {
    // An <img> applies the EXIF orientation, also when it is drawn to a canvas.
    original.src = url;
    await original.decode();
    const { naturalWidth, naturalHeight } = original;
    const side = Math.min(naturalWidth, naturalHeight);
    if (side === 0) throw new Error('The image has no size');

    // Keep the whole photo, so that it can still be moved inside its frame. Only the
    // far ends of extreme panoramas are cut, to limit memory.
    const width = Math.min(naturalWidth, side * MAX_ASPECT);
    const height = Math.min(naturalHeight, side * MAX_ASPECT);
    const scale = Math.min(1, MAX_SHORT_SIDE / side);
    const image = document.createElement('canvas');
    image.width = Math.round(width * scale);
    image.height = Math.round(height * scale);
    const context = image.getContext('2d');
    if (!context) throw new Error('Canvas is not available');
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      original,
      (naturalWidth - width) / 2,
      (naturalHeight - height) / 2,
      width,
      height,
      0,
      0,
      image.width,
      image.height,
    );
    return { id: `photo-${nextId++}`, image, crop: CENTERED, caption: '' };
  } finally {
    // Let go of the full-size photo before the next one is decoded.
    original.removeAttribute('src');
    URL.revokeObjectURL(url);
  }
}

export type ImportResult = {
  photos: Photo[];
  /** Names of files that could not be read. */
  unreadable: string[];
  /** Files left out because there was no room for them. */
  leftOut: number;
};

/** Imports files one at a time, stopping once there are as many photos as fit. */
export async function importPhotos(
  files: File[],
  room: number,
  onProgress: (current: number, total: number) => void,
): Promise<ImportResult> {
  const photos: Photo[] = [];
  const unreadable: string[] = [];
  let index = 0;
  for (; index < files.length && photos.length < room; index++) {
    const file = files[index];
    onProgress(index + 1, files.length);
    try {
      photos.push(await importPhoto(file));
    } catch {
      unreadable.push(file.name);
    }
  }
  return { photos, unreadable, leftOut: files.length - index };
}
