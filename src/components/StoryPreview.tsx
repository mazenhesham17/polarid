import { useEffect, useRef, useState } from 'react';
import { Stage } from 'react-konva';
import { STORY } from '../lib/dimensions';
import { loadFonts } from '../lib/fonts';
import { hasText } from '../state/storyReducer';
import type { Story } from '../types';
import { StoryScene } from './StoryScene';

export function StoryPreview({ story }: { story: Story }) {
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

  return (
    <div className="preview" ref={frame} role="img" aria-label={label}>
      {width > 0 && (
        <Stage width={width} height={STORY.height * scale} scaleX={scale} scaleY={scale}>
          {/* Text is measured while rendering, so start over when a font arrives. */}
          <StoryScene key={fontVersion} story={story} />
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
