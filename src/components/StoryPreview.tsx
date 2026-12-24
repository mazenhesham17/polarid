import { useEffect, useRef, useState } from 'react';
import { Stage } from 'react-konva';
import { STORY } from '../lib/dimensions';
import { loadFonts } from '../lib/fonts';
import { hasText, toFront } from '../state/storyReducer';
import type { Story } from '../types';
import { StoryScene } from './StoryScene';

type Props = {
  story: Story;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
};

export function StoryPreview({ story, selectedId, onSelect, onMove }: Props) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const fontVersion = useFontVersion([story.text, ...story.photos.map((p) => p.caption)]);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const scale = width / STORY.width;
  const count = story.photos.length;
  const label =
    `Story preview with ${count} ${count === 1 ? 'photo' : 'photos'}` +
    (hasText(story) ? `. Center text: ${story.text.trim()}` : '');

  // A dragged card is shown on top at once; the story itself changes when it is dropped.
  const dragged = story.placements.find((p) => p.photoId === draggedId);
  const shown = dragged
    ? { ...story, placements: toFront(story.placements, dragged) }
    : story;

  return (
    <div className="preview" ref={frame} role="img" aria-label={label}>
      {width > 0 && (
        <Stage width={width} height={STORY.height * scale} scaleX={scale} scaleY={scale}>
          {/* Text is measured while rendering, so start over when a font arrives. */}
          <StoryScene
            key={fontVersion}
            story={shown}
            editing={{
              selectedId: draggedId ?? selectedId,
              onSelect,
              onDragStart: setDraggedId,
              onMove: (id, x, y) => {
                setDraggedId(null);
                onMove(id, x, y);
              },
            }}
          />
        </Stage>
      )}
    </div>
  );
}

/** Loads the fonts for these texts and counts up each time more of them are ready. */
function useFontVersion(texts: string[]): number {
  const [version, setVersion] = useState(0);
  const key = JSON.stringify(texts);

  useEffect(() => {
    const onLoaded = () => setVersion((v) => v + 1);
    document.fonts.addEventListener('loadingdone', onLoaded);
    return () => document.fonts.removeEventListener('loadingdone', onLoaded);
  }, []);

  useEffect(() => {
    // The preview still works with a fallback font; exporting reports the problem.
    loadFonts(JSON.parse(key) as string[]).catch(() => undefined);
  }, [key]);

  return version;
}
