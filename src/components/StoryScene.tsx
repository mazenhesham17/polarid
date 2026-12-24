import { Layer, Rect } from 'react-konva';
import { STORY } from '../lib/dimensions';
import { hasText } from '../state/storyReducer';
import type { Story } from '../types';
import { PolaroidCard } from './PolaroidCard';
import { TextCard } from './TextCard';

export type SceneEditing = {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onDragStart: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
};

/**
 * The whole story in story coordinates. Both the preview and the export draw this;
 * only the preview passes editing, which adds the selection outline and dragging.
 */
export function StoryScene({ story, editing }: { story: Story; editing?: SceneEditing }) {
  const photos = new Map(story.photos.map((photo) => [photo.id, photo]));
  const deselect = editing && (() => editing.onSelect(null));
  return (
    <Layer listening={editing !== undefined}>
      <Rect
        width={STORY.width}
        height={STORY.height}
        fill={story.background}
        preventDefault={false}
        onClick={deselect}
        onTap={deselect}
      />
      {story.placements.map((placement) => {
        const photo = photos.get(placement.photoId);
        if (!photo) return null;
        const { id } = photo;
        return (
          <PolaroidCard
            key={id}
            photo={photo}
            placement={placement}
            editing={
              editing && {
                selected: editing.selectedId === id,
                onSelect: () => editing.onSelect(id),
                onDragStart: () => editing.onDragStart(id),
                onMove: (x, y) => editing.onMove(id, x, y),
              }
            }
          />
        );
      })}
      {hasText(story) && <TextCard text={story.text} onTap={deselect} />}
    </Layer>
  );
}
