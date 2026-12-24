import type { ChangeEvent } from 'react';
import { MAX_PHOTOS } from '../lib/dimensions';

export type ExportState =
  | { status: 'idle' | 'working' | 'failed' }
  | { status: 'ready'; file: File; url: string; shareable: boolean };

type Props = {
  photoCount: number;
  text: string;
  importing: boolean;
  exported: ExportState;
  onPickFiles: (files: File[]) => void;
  onText: (text: string) => void;
  onShuffle: () => void;
  onExport: () => void;
  onShare: (file: File) => void;
};

export function Controls(props: Props) {
  const { photoCount, text, importing, exported } = props;
  const full = photoCount >= MAX_PHOTOS;
  const empty = photoCount === 0;

  const pickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ''; // so that picking the same files again still counts
    if (files.length > 0) props.onPickFiles(files);
  };

  return (
    <div className="controls">
      <div className="row">
        <label className={empty ? 'button primary' : 'button'}>
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={importing || full}
            onChange={pickFiles}
          />
          {empty ? 'Choose photos' : 'Add photos'}
        </label>
        <button type="button" className="button" disabled={empty} onClick={props.onShuffle}>
          Shuffle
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
        />
      </label>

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
