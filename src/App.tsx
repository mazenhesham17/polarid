import { useEffect, useReducer, useState } from 'react';
import { Controls, type ExportState } from './components/Controls';
import { StoryPreview } from './components/StoryPreview';
import { MAX_PHOTOS } from './lib/dimensions';
import { canShare, exportStory, shareStory } from './lib/exportStory';
import { importPhotos, type ImportResult } from './lib/importPhoto';
import { createStory, storyReducer } from './state/storyReducer';
import type { Story } from './types';

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

export function App() {
  const [story, dispatch] = useReducer(storyReducer, undefined, () => createStory(newSeed()));
  const [progress, setProgress] = useState('');
  const [notices, setNotices] = useState<string[]>([]);
  // An export belongs to the exact story it was made from; any edit outdates it.
  const [latest, setLatest] = useState<{ story: Story; state: ExportState }>();
  const [shareFailed, setShareFailed] = useState(false);
  const exported: ExportState = latest?.story === story ? latest.state : { status: 'idle' };

  const url = latest?.state.status === 'ready' ? latest.state.url : undefined;
  useEffect(() => {
    if (url) return () => URL.revokeObjectURL(url);
  }, [url]);

  const pickFiles = async (files: File[]) => {
    setNotices([]);
    const result = await importPhotos(files, MAX_PHOTOS - story.photos.length, (current, total) =>
      setProgress(`Adding photo ${current} of ${total}`),
    );
    setProgress('');
    setNotices(describe(result));
    dispatch({ type: 'addPhotos', photos: result.photos });
  };

  const createImage = async () => {
    const finish = (state: ExportState) =>
      setLatest((current) => (current?.story === story ? { story, state } : current));
    setShareFailed(false);
    setLatest({ story, state: { status: 'working' } });
    try {
      const file = await exportStory(story);
      finish({
        status: 'ready',
        file,
        url: URL.createObjectURL(file),
        shareable: canShare(file),
      });
    } catch {
      finish({ status: 'failed' });
    }
  };

  const share = (file: File) => {
    setShareFailed(false);
    shareStory(file).catch(() => setShareFailed(true));
  };

  return (
    <main className="app">
      <h1>Polaroid Story</h1>
      <div className="stage">
        <StoryPreview story={story} />
        {story.photos.length === 0 && !progress && (
          <p className="hint">Choose up to {MAX_PHOTOS} photos to start your pile.</p>
        )}
      </div>
      <div className="panel">
        <Controls
          photoCount={story.photos.length}
          text={story.text}
          importing={progress !== ''}
          exported={exported}
          onPickFiles={pickFiles}
          onText={(text) => dispatch({ type: 'setText', text })}
          onShuffle={() => dispatch({ type: 'shuffle', seed: newSeed() })}
          onExport={createImage}
          onShare={share}
        />
        <div className="messages" role="status">
          {progress && <p>{progress}</p>}
          {notices.map((notice) => (
            <p key={notice}>{notice}</p>
          ))}
          {exported.status === 'ready' && <p>Your image is ready.</p>}
        </div>
        <div className="messages error" role="alert">
          {exported.status === 'failed' && (
            <p>The image could not be created. Your story is still here, so you can try again.</p>
          )}
          {exported.status === 'ready' && shareFailed && (
            <p>Sharing did not work. Download the image instead.</p>
          )}
        </div>
      </div>
    </main>
  );
}

function describe({ unreadable, leftOut }: ImportResult): string[] {
  const notices: string[] = [];
  if (unreadable.length > 0) {
    notices.push(`Skipped because this browser cannot read it: ${unreadable.join(', ')}`);
  }
  if (leftOut > 0) {
    notices.push(
      `A story holds ${MAX_PHOTOS} photos, so the last ${leftOut === 1 ? 'one was' : `${leftOut} were`} left out.`,
    );
  }
  return notices;
}
