import { describe, expect, it } from 'vitest';
import type { Photo } from '../types';
import { createStory, MONTHS, storyReducer, type StoryAction } from './storyReducer';

const photos = (count: number, prefix = 'p'): Photo[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${prefix}${i}`,
    image: { width: 600, height: 800 } as HTMLCanvasElement,
    crop: { x: 0.5, y: 0.5, zoom: 1 },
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
      handPlaced: false,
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

  const apply = (story = withPhotos(5), ...actions: StoryAction[]) =>
    actions.reduce(storyReducer, story);
  const at = (story: ReturnType<typeof withPhotos>, id: string) =>
    story.placements.find((p) => p.photoId === id);

  it('brings a photo to the front and leaves the rest in order', () => {
    const story = withPhotos(5);
    const [first, ...rest] = story.placements;
    const next = apply(story, { type: 'bringToFront', id: first.photoId });
    expect(next.placements).toEqual([...rest, first]);
    expect(apply(next, { type: 'bringToFront', id: first.photoId })).toBe(next);
  });

  it('moves a photo to the front, with its center kept on the canvas', () => {
    const next = apply(withPhotos(5), { type: 'movePhoto', id: 'p2', x: -80, y: 700 });
    expect(next.placements.at(-1)).toMatchObject({ photoId: 'p2', x: 0, y: 700 });
    expect(next.handPlaced).toBe(true);
  });

  it('only lets Shuffle move cards once they are placed by hand', () => {
    const moved = apply(withPhotos(5), { type: 'movePhoto', id: 'p2', x: 100, y: 700 });

    expect(apply(moved, { type: 'setText', text: 'Hi' }).placements).toBe(moved.placements);

    const fewer = apply(moved, { type: 'deletePhoto', id: 'p0' });
    expect(fewer.placements).toEqual(moved.placements.filter((p) => p.photoId !== 'p0'));

    const more = apply(moved, { type: 'addPhotos', photos: photos(2, 'q') });
    expect(more.placements.slice(0, 5)).toEqual(moved.placements);
    expect(more.placements.slice(5).map((p) => p.photoId).sort()).toEqual(['q0', 'q1']);
    expect(new Set(more.placements.map((p) => p.scale)).size).toBe(1);

    const shuffled = apply(moved, { type: 'shuffle', seed: 1 });
    expect(shuffled.placements).toEqual(withPhotos(5).placements);
    expect(shuffled.handPlaced).toBe(false);
  });

  it('lays the rest out again after a delete, down to an empty story', () => {
    const story = apply(withPhotos(2), { type: 'deletePhoto', id: 'p0' });
    expect(story.photos.map((p) => p.id)).toEqual(['p1']);
    expect(story.placements).toHaveLength(1);
    const empty = apply(
      story,
      { type: 'movePhoto', id: 'p1', x: 5, y: 5 },
      { type: 'deletePhoto', id: 'p1' },
    );
    expect(empty).toMatchObject({ photos: [], placements: [], handPlaced: false });
  });

  it('changes one caption', () => {
    const next = apply(withPhotos(3), { type: 'setCaption', id: 'p1', caption: 'Beach' });
    expect(next.photos.map((p) => p.caption)).toEqual(['', 'Beach', '']);
  });

  it('crops one photo, within its edges', () => {
    const story = withPhotos(3);
    const crop = { x: 0.5, y: 0, zoom: 2 };
    const next = apply(story, { type: 'setCrop', id: 'p1', crop });
    expect(next.photos[1].crop).toEqual({ x: 0.5, y: 0.1875, zoom: 2 });
    expect(next.photos[0]).toBe(story.photos[0]);
    expect(next.placements).toBe(story.placements);
    expect(apply(next, { type: 'setCrop', id: 'p1', crop })).toBe(next);
  });

  it('replaces an image, centers it, and keeps the caption and position', () => {
    const story = apply(
      withPhotos(3),
      { type: 'setCaption', id: 'p1', caption: 'Beach' },
      { type: 'setCrop', id: 'p1', crop: { x: 0.5, y: 0.4, zoom: 2 } },
    );
    const image = { width: 1 } as HTMLCanvasElement;
    const next = apply(story, { type: 'replaceImage', id: 'p1', image });
    expect(next.photos[1]).toEqual({
      id: 'p1',
      image,
      crop: { x: 0.5, y: 0.5, zoom: 1 },
      caption: 'Beach',
    });
    expect(at(next, 'p1')).toBe(at(story, 'p1'));
  });

  it('fills months in photo order and leaves later captions alone', () => {
    const story = apply(withPhotos(13), { type: 'setCaption', id: 'p12', caption: 'Extra' });
    const next = apply(story, { type: 'reorderPhoto', id: 'p0', by: 1 }, { type: 'fillMonths' });
    expect(next.photos.map((p) => p.caption)).toEqual([...MONTHS, 'Extra']);
    expect(next.photos[0].id).toBe('p1');
    expect(apply(next, { type: 'fillMonths' })).toBe(next);
  });

  it('reorders photos without moving cards, and stops at the ends', () => {
    const story = withPhotos(3);
    const next = apply(story, { type: 'reorderPhoto', id: 'p2', by: -1 });
    expect(next.photos.map((p) => p.id)).toEqual(['p0', 'p2', 'p1']);
    expect(next.placements).toBe(story.placements);
    expect(apply(story, { type: 'reorderPhoto', id: 'p0', by: -1 })).toBe(story);
    expect(apply(story, { type: 'reorderPhoto', id: 'p2', by: 1 })).toBe(story);
  });

  it('ignores actions for photos that are gone', () => {
    const story = withPhotos(2);
    const id = 'missing';
    const actions: StoryAction[] = [
      { type: 'bringToFront', id },
      { type: 'movePhoto', id, x: 1, y: 1 },
      { type: 'setCaption', id, caption: 'x' },
      { type: 'setCrop', id, crop: { x: 0.5, y: 0.5, zoom: 2 } },
      { type: 'replaceImage', id, image: {} as HTMLCanvasElement },
      { type: 'reorderPhoto', id, by: 1 },
      { type: 'deletePhoto', id },
    ];
    for (const action of actions) expect(apply(story, action)).toBe(story);
  });
});
