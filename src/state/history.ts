import type { Story } from '../types';
import { createStory, storyReducer, type StoryAction } from './storyReducer';

export type History = {
  past: Story[];
  present: Story;
  future: Story[];
  /** The text field being typed in. Its keystrokes together make one undo step. */
  typing: string | null;
};

export type HistoryAction = StoryAction | { type: 'undo' } | { type: 'redo' } | { type: 'endTyping' };

/** Old steps are dropped so that deleted and replaced photos do not pile up in memory. */
const MAX_STEPS = 50;

export function createHistory(seed: number): History {
  return { past: [], present: createStory(seed), future: [], typing: null };
}

export function historyReducer(history: History, action: HistoryAction): History {
  const { past, present, future } = history;
  switch (action.type) {
    case 'undo': {
      const previous = past.at(-1);
      if (!previous) return history;
      return {
        past: past.slice(0, -1),
        present: previous,
        future: [present, ...future],
        typing: null,
      };
    }
    case 'redo': {
      const [next, ...rest] = future;
      if (!next) return history;
      return { past: [...past, present], present: next, future: rest, typing: null };
    }
    case 'endTyping':
      return history.typing === null ? history : { ...history, typing: null };
    default: {
      const next = storyReducer(present, action);
      if (next === present) return history;
      const typing = fieldOf(action);
      if (typing !== null && typing === history.typing) {
        return { ...history, present: next, future: [] };
      }
      return { past: [...past, present].slice(-MAX_STEPS), present: next, future: [], typing };
    }
  }
}

function fieldOf(action: StoryAction): string | null {
  if (action.type === 'setText') return 'text';
  if (action.type === 'setCaption') return `caption ${action.id}`;
  return null;
}
