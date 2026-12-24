import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { CENTERED, drawCropped, limitCrop, MAX_ZOOM, panCrop } from '../lib/crop';
import type { Crop, Photo } from '../types';

type Props = {
  photo: Photo;
  onCrop: (crop: Crop) => void;
  /** The finger, mouse or key was let go: the change so far is one undo step. */
  onEndEdit: () => void;
};

const SIZE = 560;
const KEY_STEP = 0.04;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-KEY_STEP, 0],
  ArrowRight: [KEY_STEP, 0],
  ArrowUp: [0, -KEY_STEP],
  ArrowDown: [0, KEY_STEP],
};

type Touch = { x: number; y: number };

/** Middle of the fingers, and how far they are apart (0 for one finger). */
function measure(touches: Touch[]) {
  const [a, b = a] = touches;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: Math.hypot(a.x - b.x, a.y - b.y) };
}

export function CropEditor({ photo, onCrop, onEndEdit }: Props) {
  const { image, crop } = photo;
  const canvas = useRef<HTMLCanvasElement>(null);
  const touches = useRef(new Map<number, Touch>());
  const start = useRef({ x: 0, y: 0, spread: 0, crop });

  useEffect(() => {
    if (canvas.current) drawCropped(canvas.current, image, crop);
  }, [image, crop]);

  // Every move is measured from where the gesture began; a finger more or less starts a new one.
  const restart = () => {
    if (touches.current.size > 0) start.current = { ...measure([...touches.current.values()]), crop };
  };

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0 || touches.current.size === 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    restart();
  };

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!touches.current.has(event.pointerId)) return;
    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const now = measure([...touches.current.values()]);
    const from = start.current;
    const zoom = from.spread > 0 ? (from.crop.zoom * now.spread) / from.spread : from.crop.zoom;
    const frame = event.currentTarget.clientWidth;
    const zoomed = limitCrop(image, { ...from.crop, zoom });
    onCrop(panCrop(image, zoomed, (now.x - from.x) / frame, (now.y - from.y) / frame));
  };

  const onPointerEnd = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!touches.current.delete(event.pointerId)) return;
    restart();
    if (touches.current.size === 0) onEndEdit();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    onCrop(panCrop(image, crop, ...step));
  };

  return (
    <div className="crop">
      <p className="note" id="crop-hint">
        Drag the photo to move it inside its frame. Pinch or use the slider to zoom.
      </p>
      <canvas
        ref={canvas}
        width={SIZE}
        height={SIZE}
        tabIndex={0}
        role="application"
        aria-label="Photo position, move with the arrow keys"
        aria-describedby="crop-hint"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        onBlur={onEndEdit}
      />
      <label className="field">
        <span>Zoom</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
          onChange={(event) =>
            onCrop(limitCrop(image, { ...crop, zoom: Number(event.target.value) }))
          }
          onPointerUp={onEndEdit}
          onBlur={onEndEdit}
        />
      </label>
      <button
        type="button"
        className="button"
        onClick={() => {
          onCrop(CENTERED);
          onEndEdit();
        }}
      >
        Reset position
      </button>
    </div>
  );
}
