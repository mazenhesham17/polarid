import type { Ref } from 'react';
import { MAX_PHOTOS } from '../lib/dimensions';
import { BackgroundPicker } from './BackgroundPicker';
import { FileButton } from './FileButton';

export type ExportState =
  | { status: 'idle' | 'working' | 'failed' }
  | { status: 'ready'; file: File; url: string; shareable: boolean };

type Props = {
  photoCount: number;
  text: string;
  background: string;
  canUndo: boolean;
  canRedo: boolean;
  undoButton: Ref<HTMLButtonElement>;
  importing: boolean;
  exported: ExportState;
  onPickFiles: (files: File[]) => void;
  onText: (text: string) => void;
  onEndTyping: () => void;
  onBackground: (color: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onShuffle: () => void;
  onExport: () => void;
  onShare: (file: File) => void;
};

export function Controls({ undoButton, ...props }: Props) {
  const { photoCount, text, importing, exported } = props;
  const full = photoCount >= MAX_PHOTOS;
  const empty = photoCount === 0;

  return (
    <div className="controls">
      <div className="row">
        <FileButton
          label={empty ? 'Choose photos' : 'Add photos'}
          multiple
          primary={empty}
          disabled={importing || full}
          onFiles={props.onPickFiles}
        />
        <button type="button" className="button" disabled={empty} onClick={props.onShuffle}>
          Shuffle
        </button>
      </div>
      <div className="row">
        <button
          type="button"
          className="button"
          ref={undoButton}
          disabled={!props.canUndo}
          onClick={props.onUndo}
        >
          Undo
        </button>
        <button
          type="button"
          className="button"
          disabled={!props.canRedo}
          onClick={props.onRedo}
        >
          Redo
        </button>
      </div>

      <label className="field">
        <span>Center text</span>
        <textarea
          rows={2}
          dir="auto"
          value={text}
          placeholder="Our summer in Cairo"
          onChange={(event) => props.onText(event.target.value)}
          onBlur={props.onEndTyping}
        />
      </label>

      <BackgroundPicker value={props.background} onChange={props.onBackground} />

      <div className="row">
        {exported.status === 'ready' ? (
          <>
            {exported.shareable && (
              <button
                type="button"
                className="button primary"
                onClick={() => props.onShare(exported.file)}
              >
                Share
              </button>
            )}
            <a
              className={exported.shareable ? 'button' : 'button primary'}
              href={exported.url}
              download={exported.file.name}
            >
              Download
            </a>
          </>
        ) : (
          <button
            type="button"
            className={empty ? 'button' : 'button primary'}
            disabled={empty || importing || exported.status === 'working'}
            onClick={props.onExport}
          >
            {exported.status === 'working' && 'Creating image…'}
            {exported.status === 'failed' && 'Try again'}
            {exported.status === 'idle' && 'Create image'}
          </button>
        )}
      </div>
    </div>
  );
}
