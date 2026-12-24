import { useEffect, useReducer, useRef, useState } from 'react';
import { Controls, type ExportState } from './components/Controls';
import { PhotoList } from './components/PhotoList';
import { SelectedPhoto } from './components/SelectedPhoto';
import { StoryPreview } from './components/StoryPreview';
import { MAX_PHOTOS } from './lib/dimensions';
import { canShare, exportStory, shareStory } from './lib/exportStory';
import { importPhotos, type ImportResult } from './lib/importPhoto';
import { createHistory, historyReducer } from './state/history';
import type { Story } from './types';

const newSeed = () => Math.floor(Math.random() * 2 ** 32);

export function App() {
  const [history, dispatch] = useReducer(historyReducer, undefined, () =>
    createHistory(newSeed()),
  );
  const story = history.present;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedIndex = story.photos.findIndex((photo) => photo.id === selectedId);
  const undoButton = useRef<HTMLButtonElement>(null);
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      // Text fields have their own undo.
      if (event.target instanceof Element && event.target.matches('textarea, input[type=text]')) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      event.preventDefault();
      dispatch({ type: key === 'y' || event.shiftKey ? 'redo' : 'undo' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const select = (id: string | null) => {
    setSelectedId(id);
    if (id) dispatch({ type: 'bringToFront', id });
  };

  const deletePhoto = (id: string) => {
    dispatch({ type: 'deletePhoto', id });
    // The button that was pressed is gone, so leave the focus on the way back.
    undoButton.current?.focus({ preventScroll: true });
  };

  const replacePhoto = async (id: string, file: File) => {
    setNotices([]);
    const { photos, unreadable } = await importPhotos([file], 1, () =>
      setProgress('Replacing photo'),
    );
    setProgress('');
    setNotices(describe({ photos, unreadable, leftOut: 0 }));
    if (photos.length > 0) dispatch({ type: 'replaceImage', id, image: photos[0].image });
  };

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
        <StoryPreview
          story={story}
          selectedId={selectedId}
          onSelect={select}
          onMove={(id, x, y) => {
            setSelectedId(id);
            dispatch({ type: 'movePhoto', id, x, y });
          }}
        />
        {story.photos.length === 0 && !progress && (
          <p className="hint">Choose up to {MAX_PHOTOS} photos to start your pile.</p>
        )}
      </div>
      <div className="panel">
        {selectedId && selectedIndex >= 0 && (
          <SelectedPhoto
            key={selectedId}
            photo={story.photos[selectedIndex]}
            number={selectedIndex + 1}
            busy={progress !== ''}
            onCaption={(caption) => dispatch({ type: 'setCaption', id: selectedId, caption })}
            onCrop={(crop) => dispatch({ type: 'setCrop', id: selectedId, crop })}
            onEndEdit={() => dispatch({ type: 'endEdit' })}
            onReplace={(file) => void replacePhoto(selectedId, file)}
            onDelete={() => deletePhoto(selectedId)}
            onDone={() => setSelectedId(null)}
          />
        )}
        <Controls
          photoCount={story.photos.length}
          text={story.text}
          background={story.background}
          canUndo={history.past.length > 0}
          canRedo={history.future.length > 0}
          undoButton={undoButton}
          importing={progress !== ''}
          exported={exported}
          onPickFiles={pickFiles}
          onText={(text) => dispatch({ type: 'setText', text })}
          onEndEdit={() => dispatch({ type: 'endEdit' })}
          onBackground={(background) => dispatch({ type: 'setBackground', background })}
          onUndo={() => dispatch({ type: 'undo' })}
          onRedo={() => dispatch({ type: 'redo' })}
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
        {story.photos.length > 0 && (
          <PhotoList
            photos={story.photos}
            selectedId={selectedId}
            onSelect={select}
            onCaption={(id, caption) => dispatch({ type: 'setCaption', id, caption })}
            onEndEdit={() => dispatch({ type: 'endEdit' })}
            onReorder={(id, by) => dispatch({ type: 'reorderPhoto', id, by })}
            onDelete={deletePhoto}
            onFillMonths={() => dispatch({ type: 'fillMonths' })}
          />
        )}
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
