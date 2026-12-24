import { useState } from 'react';
import type { Crop, Photo } from '../types';
import { CropEditor } from './CropEditor';
import { FileButton } from './FileButton';

type Props = {
  photo: Photo;
  number: number;
  busy: boolean;
  onCaption: (caption: string) => void;
  onCrop: (crop: Crop) => void;
  onEndEdit: () => void;
  onReplace: (file: File) => void;
  onDelete: () => void;
  onDone: () => void;
};

export function SelectedPhoto(props: Props) {
  const { photo, number, busy } = props;
  const [adjusting, setAdjusting] = useState(false);
  return (
    <section className="selected" aria-label="Selected photo">
      <label className="field">
        <span>Caption for photo {number}</span>
        <input
          type="text"
          dir="auto"
          value={photo.caption}
          onChange={(event) => props.onCaption(event.target.value)}
          onBlur={props.onEndEdit}
        />
      </label>
      <button
        type="button"
        className="button"
        aria-expanded={adjusting}
        onClick={() => setAdjusting(!adjusting)}
      >
        {adjusting ? 'Close adjusting' : 'Adjust photo'}
      </button>
      {adjusting && (
        <CropEditor photo={photo} onCrop={props.onCrop} onEndEdit={props.onEndEdit} />
      )}
      <div className="row">
        <FileButton label="Replace" disabled={busy} onFiles={([file]) => props.onReplace(file)} />
        <button type="button" className="button" onClick={props.onDelete}>
          Delete
        </button>
        <button type="button" className="button" onClick={props.onDone}>
          Done
        </button>
      </div>
    </section>
  );
}
