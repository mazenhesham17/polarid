import { describe, expect, it } from 'vitest';
import type { Photo } from '../types';
import { createStory, storyReducer } from './storyReducer';

const photos = (count: number, prefix = 'p'): Photo[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${prefix}${i}`,
    image: {} as HTMLCanvasElement,
    caption: '',
  }));

const withPhotos = (count: number) =>
  storyReducer(createStory(1), { type: 'addPhotos', photos: photos(count) });

describe('storyReducer', () => {
  it('starts empty', () => {
    expect(createStory(9)).toEqual({
      photos: [],
      placements: [],
      text: '',
      background: '#D1D1D1',
      seed: 9,
    });
  });

  it('lays photos out as soon as they are added', () => {
    const story = withPhotos(5);
    expect(story.placements).toHaveLength(5);
  });

  it('appends later photos and keeps the first 30', () => {
    const story = storyReducer(withPhotos(28), { type: 'addPhotos', photos: photos(5, 'q') });
    expect(story.photos).toHaveLength(30);
    expect(story.photos.slice(-2).map((p) => p.id)).toEqual(['q0', 'q1']);
    expect(story.placements).toHaveLength(30);
  });

  it('keeps the same state when nothing is added or changed', () => {
    const story = withPhotos(3);
    expect(storyReducer(story, { type: 'addPhotos', photos: [] })).toBe(story);
    expect(storyReducer(story, { type: 'setText', text: '' })).toBe(story);
  });

  it('moves photos only when the center card appears or disappears', () => {
    const empty = withPhotos(12);
    const blank = storyReducer(empty, { type: 'setText', text: ' \n' });
    expect(blank.placements).toBe(empty.placements);

    const shown = storyReducer(blank, { type: 'setText', text: 'Hi' });
    expect(shown.placements).not.toEqual(empty.placements);

    const longer = storyReducer(shown, { type: 'setText', text: 'Hi there' });
    expect(longer.placements).toBe(shown.placements);

    const cleared = storyReducer(longer, { type: 'setText', text: '' });
    expect(cleared.placements).toEqual(empty.placements);
  });

  it('shuffles to a new layout and keeps photos and text', () => {
    const story = storyReducer(withPhotos(12), { type: 'setText', text: 'Hi' });
    const shuffled = storyReducer(story, { type: 'shuffle', seed: 2 });
    expect(shuffled.placements).not.toEqual(story.placements);
    expect(shuffled.photos).toBe(story.photos);
    expect(shuffled.text).toBe('Hi');
    expect(storyReducer(shuffled, { type: 'shuffle', seed: 1 }).placements).toEqual(
      story.placements,
    );
  });
});
