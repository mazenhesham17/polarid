import { CENTERED, limitCrop } from '../lib/crop';
import { DEFAULT_BACKGROUND, MAX_PHOTOS, STORY } from '../lib/dimensions';
import { createLayout } from '../lib/layout';
import type { Crop, Photo, Placement, Story } from '../types';

export type StoryAction =
  | { type: 'addPhotos'; photos: Photo[] }
  | { type: 'setText'; text: string }
  | { type: 'shuffle'; seed: number }
  | { type: 'setBackground'; background: string }
  | { type: 'bringToFront'; id: string }
  | { type: 'movePhoto'; id: string; x: number; y: number }
  | { type: 'setCaption'; id: string; caption: string }
  | { type: 'setCrop'; id: string; crop: Crop }
  | { type: 'fillMonths' }
  | { type: 'reorderPhoto'; id: string; by: -1 | 1 }
  | { type: 'replaceImage'; id: string; image: HTMLCanvasElement }
  | { type: 'deletePhoto'; id: string };

export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** Blank text hides the center card. */
export const hasText = (story: Pick<Story, 'text'>) => story.text.trim() !== '';

export function createStory(seed: number): Story {
  return {
    photos: [],
    placements: [],
    text: '',
    background: DEFAULT_BACKGROUND,
    seed,
    handPlaced: false,
  };
}

/** Returns the same object when an action changes nothing. */
export function storyReducer(story: Story, action: StoryAction): Story {
  switch (action.type) {
    case 'addPhotos': {
      const photos = [...story.photos, ...action.photos].slice(0, MAX_PHOTOS);
      if (photos.length === story.photos.length) return story;
      const next = { ...story, photos };
      return story.handPlaced ? addAround(next) : arrange(next);
    }
    case 'setText': {
      if (action.text === story.text) return story;
      const next = { ...story, text: action.text };
      // Photos only move when the center card appears or disappears.
      return story.handPlaced || hasText(next) === hasText(story) ? next : arrange(next);
    }
    case 'shuffle':
      return arrange({ ...story, seed: action.seed, handPlaced: false });
    case 'setBackground':
      return action.background === story.background
        ? story
        : { ...story, background: action.background };
    case 'bringToFront': {
      const placement = story.placements.find((p) => p.photoId === action.id);
      if (!placement || placement === story.placements.at(-1)) return story;
      return { ...story, placements: toFront(story.placements, placement) };
    }
    case 'movePhoto': {
      const placement = story.placements.find((p) => p.photoId === action.id);
      if (!placement) return story;
      const moved = { ...placement, ...insideStory(action) };
      return { ...story, placements: toFront(story.placements, moved), handPlaced: true };
    }
    case 'setCaption':
      return changePhoto(story, action.id, { caption: action.caption });
    case 'replaceImage':
      return changePhoto(story, action.id, { image: action.image, crop: CENTERED });
    case 'setCrop': {
      const photo = story.photos.find((p) => p.id === action.id);
      if (!photo) return story;
      const crop = limitCrop(photo.image, action.crop);
      const { x, y, zoom } = photo.crop;
      if (crop.x === x && crop.y === y && crop.zoom === zoom) return story;
      return changePhoto(story, action.id, { crop });
    }
    case 'fillMonths': {
      if (story.photos.every((photo, i) => photo.caption === (MONTHS[i] ?? photo.caption))) {
        return story;
      }
      const photos = story.photos.map((photo, i) => ({
        ...photo,
        caption: MONTHS[i] ?? photo.caption,
      }));
      return { ...story, photos };
    }
    case 'reorderPhoto': {
      const from = story.photos.findIndex((photo) => photo.id === action.id);
      const to = from + action.by;
      if (from < 0 || to < 0 || to >= story.photos.length) return story;
      const photos = [...story.photos];
      [photos[from], photos[to]] = [photos[to], photos[from]];
      return { ...story, photos };
    }
    case 'deletePhoto': {
      const photos = story.photos.filter((photo) => photo.id !== action.id);
      if (photos.length === story.photos.length) return story;
      if (photos.length > 0 && story.handPlaced) {
        const placements = story.placements.filter((p) => p.photoId !== action.id);
        return { ...story, photos, placements };
      }
      return arrange({ ...story, photos, handPlaced: false });
    }
  }
}

/** Keeps the center of a card on the canvas, so that it can always be grabbed again. */
export function insideStory({ x, y }: { x: number; y: number }) {
  return {
    x: Math.min(Math.max(x, 0), STORY.width),
    y: Math.min(Math.max(y, 0), STORY.height),
  };
}

export function toFront(placements: Placement[], placement: Placement): Placement[] {
  return [...placements.filter((p) => p.photoId !== placement.photoId), placement];
}

function changePhoto(story: Story, id: string, change: Partial<Photo>): Story {
  const photo = story.photos.find((p) => p.id === id);
  if (!photo) return story;
  const changed = { ...photo, ...change };
  if (
    changed.caption === photo.caption &&
    changed.image === photo.image &&
    changed.crop === photo.crop
  ) {
    return story;
  }
  return { ...story, photos: story.photos.map((p) => (p === photo ? changed : p)) };
}

function arrange(story: Story): Story {
  return { ...story, placements: layoutOf(story) };
}

/** Adds cards for new photos on top, and leaves the cards placed by hand alone. */
function addAround(story: Story): Story {
  const placed = new Set(story.placements.map((p) => p.photoId));
  const scale = story.placements[0].scale;
  const added = layoutOf(story).filter((p) => !placed.has(p.photoId));
  return { ...story, placements: [...story.placements, ...added.map((p) => ({ ...p, scale }))] };
}

function layoutOf(story: Story): Placement[] {
  const ids = story.photos.map((photo) => photo.id);
  return createLayout(ids, story.seed, hasText(story));
}
