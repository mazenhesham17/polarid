import { Layer, Rect } from 'react-konva';
import { STORY } from '../lib/dimensions';
import { hasText } from '../state/storyReducer';
import type { Story } from '../types';
import { PolaroidCard } from './PolaroidCard';
import { TextCard } from './TextCard';

/** The whole story in story coordinates. Both the preview and the export draw this. */
export function StoryScene({ story }: { story: Story }) {
  const photos = new Map(story.photos.map((photo) => [photo.id, photo]));
  return (
    <Layer listening={false}>
      <Rect width={STORY.width} height={STORY.height} fill={story.background} />
      {story.placements.map((placement) => {
        const photo = photos.get(placement.photoId);
        return photo && <PolaroidCard key={photo.id} photo={photo} placement={placement} />;
      })}
      {hasText(story) && <TextCard text={story.text} />}
    </Layer>
  );
}
