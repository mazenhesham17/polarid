import Konva from 'konva';
import { createElement, createRef } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Stage } from 'react-konva';
import { StoryScene } from '../components/StoryScene';
import type { Story } from '../types';
import { STORY } from './dimensions';
import { loadFonts } from './fonts';

const FILE_NAME = 'polaroid-story.png';

/** Draws the story at exactly 1080 x 1920, whatever the screen. */
export async function exportStory(story: Story): Promise<File> {
  await loadFonts([story.text, ...story.photos.map((photo) => photo.caption)]);
  const canvas = drawStory(story);
  try {
    const blob = await encodePng(canvas);
    if (!blob) throw new Error('The browser could not create the image');
    return new File([blob], FILE_NAME, { type: 'image/png' });
  } finally {
    Konva.Util.releaseCanvas(canvas);
  }
}

/**
 * Chromium encodes in idle time between frames. When nothing on the page moves it
 * may put that off until the next input, so request frames until it is done.
 */
async function encodePng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  let frame = requestAnimationFrame(function keepAwake() {
    frame = requestAnimationFrame(keepAwake);
  });
  try {
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  } finally {
    cancelAnimationFrame(frame);
  }
}

function drawStory(story: Story): HTMLCanvasElement {
  const root = createRoot(document.createElement('div'));
  const stage = createRef<Konva.Stage>();
  // Konva sizes its working canvases by the device pixel ratio. At 3x this stage
  // would go over the canvas size limit of iPhones, so it is created at 1x.
  const screenRatio = Konva.pixelRatio;
  Konva.pixelRatio = 1;
  try {
    flushSync(() =>
      root.render(
        createElement(Stage, { ...STORY, ref: stage }, createElement(StoryScene, { story })),
      ),
    );
    if (!stage.current) throw new Error('The story could not be drawn');
    return stage.current.toCanvas({ ...STORY, pixelRatio: 1 });
  } finally {
    Konva.pixelRatio = screenRatio;
    root.unmount();
  }
}

export function canShare(file: File): boolean {
  return navigator.canShare?.({ files: [file] }) ?? false;
}

/** Call this directly from a tap. Closing the share sheet is not an error. */
export async function shareStory(file: File): Promise<void> {
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    throw error;
  }
}
