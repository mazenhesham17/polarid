import { useEffect, useRef } from 'react';
import { drawCropped } from '../lib/crop';
import type { Photo } from '../types';

type Props = {
  photos: Photo[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCaption: (id: string, caption: string) => void;
  onEndEdit: () => void;
  onReorder: (id: string, by: -1 | 1) => void;
  onDelete: (id: string) => void;
  onFillMonths: () => void;
};

/** Everything about captions, order and deletion, without needing the canvas. */
export function PhotoList(props: Props) {
  const { photos, selectedId } = props;
  return (
    <details className="photos">
      <summary>Photos and captions ({photos.length})</summary>
      <button type="button" className="button" onClick={props.onFillMonths}>
        Fill months
      </button>
      <p className="note">Captions the photos Jan to Dec, in the order below.</p>
      <ol>
        {photos.map((photo, i) => {
          const name = `photo ${i + 1}`;
          return (
            <li key={photo.id}>
              <div className="photo">
                <Thumbnail photo={photo} />
                <label className="field">
                  <span>Photo {i + 1} caption</span>
                  <input
                    type="text"
                    dir="auto"
                    value={photo.caption}
                    onChange={(event) => props.onCaption(photo.id, event.target.value)}
                    onBlur={props.onEndEdit}
                  />
                </label>
              </div>
              <div className="row compact">
                <button
                  type="button"
                  className="button"
                  aria-label={`Select ${name}`}
                  aria-pressed={photo.id === selectedId}
                  onClick={() => props.onSelect(photo.id)}
                >
                  Select
                </button>
                <button
                  type="button"
                  className="button"
                  aria-label={`Earlier: ${name}`}
                  disabled={i === 0}
                  onClick={() => props.onReorder(photo.id, -1)}
                >
                  Earlier
                </button>
                <button
                  type="button"
                  className="button"
                  aria-label={`Later: ${name}`}
                  disabled={i === photos.length - 1}
                  onClick={() => props.onReorder(photo.id, 1)}
                >
                  Later
                </button>
                <button
                  type="button"
                  className="button"
                  aria-label={`Delete ${name}`}
                  onClick={() => props.onDelete(photo.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </details>
  );
}

const THUMBNAIL = 128;

function Thumbnail({ photo: { image, crop } }: { photo: Photo }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (canvas.current) drawCropped(canvas.current, image, crop);
  }, [image, crop]);
  return <canvas ref={canvas} width={THUMBNAIL} height={THUMBNAIL} aria-hidden="true" />;
}
