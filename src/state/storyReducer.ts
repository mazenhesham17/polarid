import { DEFAULT_BACKGROUND, MAX_PHOTOS } from '../lib/dimensions';
import { createLayout } from '../lib/layout';
import type { Photo, Story } from '../types';

export type StoryAction =
  | { type: 'addPhotos'; photos: Photo[] }
  | { type: 'setText'; text: string }
  | { type: 'shuffle'; seed: number };

/** Blank text hides the center card. */
export const hasText = (story: Pick<Story, 'text'>) => story.text.trim() !== '';

export function createStory(seed: number): Story {
  return { photos: [], placements: [], text: '', background: DEFAULT_BACKGROUND, seed };
}

export function storyReducer(story: Story, action: StoryAction): Story {
  switch (action.type) {
    case 'addPhotos': {
      const photos = [...story.photos, ...action.photos].slice(0, MAX_PHOTOS);
      return photos.length === story.photos.length ? story : arrange({ ...story, photos });
    }
    case 'setText': {
      if (action.text === story.text) return story;
      const next = { ...story, text: action.text };
      // Photos only move when the center card appears or disappears.
      return hasText(next) === hasText(story) ? next : arrange(next);
    }
    case 'shuffle':
      return arrange({ ...story, seed: action.seed });
  }
}

function arrange(story: Story): Story {
  const ids = story.photos.map((photo) => photo.id);
  return { ...story, placements: createLayout(ids, story.seed, hasText(story)) };
}
