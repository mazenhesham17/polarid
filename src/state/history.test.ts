import { describe, expect, it } from 'vitest';
import type { Photo } from '../types';
import { createHistory, historyReducer, type History, type HistoryAction } from './history';

const photos: Photo[] = ['a', 'b', 'c'].map((id) => ({
  id,
  image: { width: 600, height: 800 } as HTMLCanvasElement,
  crop: { x: 0.5, y: 0.5, zoom: 1 },
  caption: '',
}));

const run = (history: History, ...actions: HistoryAction[]) =>
  actions.reduce(historyReducer, history);
const start = () => run(createHistory(1), { type: 'addPhotos', photos });

const edits: HistoryAction[] = [
  { type: 'addPhotos', photos: [{ ...photos[0], id: 'd' }] },
  { type: 'setText', text: 'Hi' },
  { type: 'shuffle', seed: 2 },
  { type: 'setBackground', background: '#3A3A3A' },
  { type: 'movePhoto', id: 'a', x: 1, y: 2 },
  { type: 'setCaption', id: 'a', caption: 'x' },
  { type: 'setCrop', id: 'a', crop: { x: 0.5, y: 0.4, zoom: 2 } },
  { type: 'fillMonths' },
  { type: 'reorderPhoto', id: 'a', by: 1 },
  { type: 'replaceImage', id: 'a', image: {} as HTMLCanvasElement },
  { type: 'deletePhoto', id: 'a' },
];

describe('historyReducer', () => {
  it.each(edits)('undoes and redoes $type', (edit) => {
    const before = start();
    const after = run(before, edit);
    expect(after.present).not.toBe(before.present);
    const undone = run(after, { type: 'undo' });
    expect(undone.present).toBe(before.present);
    expect(run(undone, { type: 'redo' }).present).toBe(after.present);
  });

  it('undoes bringing a photo to the front', () => {
    const before = start();
    const id = before.present.placements[0].photoId;
    const after = run(before, { type: 'bringToFront', id });
    expect(run(after, { type: 'undo' }).present).toBe(before.present);
  });

  it('restores positions placed by hand after a shuffle', () => {
    const moved = run(start(), { type: 'movePhoto', id: 'a', x: 111, y: 222 });
    const restored = run(moved, { type: 'shuffle', seed: 5 }, { type: 'undo' });
    expect(restored.present).toBe(moved.present);
    expect(restored.present.handPlaced).toBe(true);
  });

  it('steps back through many edits and forward again', () => {
    const states = [start()];
    for (const edit of edits) states.push(run(states[states.length - 1], edit));
    let history = states[states.length - 1];
    for (const state of [...states].reverse().slice(1)) {
      history = run(history, { type: 'undo' });
      expect(history.present).toBe(state.present);
    }
    for (const state of states.slice(1)) {
      history = run(history, { type: 'redo' });
      expect(history.present).toBe(state.present);
    }
  });

  it('treats typing in one field as one step', () => {
    const before = start();
    const typed = run(before, { type: 'setText', text: 'H' }, { type: 'setText', text: 'Hi' });
    expect(run(typed, { type: 'undo' }).present).toBe(before.present);

    const again = run(typed, { type: 'endEdit' }, { type: 'setText', text: 'Hi!' });
    expect(run(again, { type: 'undo' }).present.text).toBe('Hi');

    const captions = run(
      before,
      { type: 'setCaption', id: 'a', caption: 'x' },
      { type: 'setCaption', id: 'b', caption: 'y' },
      { type: 'undo' },
    );
    expect(captions.present.photos.map((p) => p.caption)).toEqual(['x', '', '']);
  });

  it('treats one drag inside the frame as one step', () => {
    const before = start();
    const crop = (zoom: number): HistoryAction => ({
      type: 'setCrop',
      id: 'a',
      crop: { x: 0.5, y: 0.5, zoom },
    });
    const once = run(before, crop(2), crop(2.5), { type: 'endEdit' });
    expect(run(once, { type: 'undo' }).present).toBe(before.present);
    const twice = run(once, crop(3), { type: 'undo' });
    expect(twice.present).toBe(once.present);
  });

  it('forgets undone steps after a new edit, but not after an edit without effect', () => {
    const undone = run(start(), { type: 'setText', text: 'Hi' }, { type: 'undo' });
    expect(run(undone, { type: 'setText', text: '' }).future).toHaveLength(1);
    expect(run(undone, { type: 'fillMonths' }).future).toHaveLength(0);
  });

  it('does nothing when there is nothing to undo or redo', () => {
    const empty = createHistory(1);
    expect(run(empty, { type: 'undo' })).toBe(empty);
    expect(run(empty, { type: 'redo' })).toBe(empty);
  });

  it('keeps at most 50 steps', () => {
    let history = start();
    for (let seed = 0; seed < 80; seed++) history = run(history, { type: 'shuffle', seed });
    expect(history.past).toHaveLength(50);
  });
});
