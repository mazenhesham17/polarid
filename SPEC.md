# Polaroid Story: build spec

## Goal

A mobile-first web app that turns 1-30 photos into a single Instagram story image (1080 x 1920). The photos appear as a pile of tilted, overlapping polaroids with handwritten captions, and one larger polaroid in the center carries the user's text.

Flow: pick photos -> see the pile immediately -> edit text and captions -> shuffle or adjust -> save or share the image.

## Hard rules

- Frontend only. No backend, accounts, analytics or uploads. Photos never leave the device.
- The preview and the exported image must use the same scene component and the same coordinates.
- The export is always exactly 1080 x 1920, whatever the screen size or device pixel ratio.
- Do not add dependencies beyond the stack below without asking.
- Do not commit real people's photos. Generate test images in code.

## Stack

- Vite, React, TypeScript with `strict: true`
- `konva` and `react-konva` for the scene, dragging and export
- `@fontsource/caveat` for Latin captions, `@fontsource/aref-ruqaa` for Arabic
- Vitest for unit tests, Playwright for one end-to-end test
- Plain CSS or CSS modules
- State in `useReducer`; no state library

## Suggested structure

```
src/
  App.tsx
  types.ts
  state/storyReducer.ts
  lib/random.ts          seeded random generator
  lib/layout.ts          pure layout function
  lib/importPhoto.ts     decode, crop, downscale
  lib/exportStory.ts     render, share, download
  components/StoryScene.tsx      all Konva shapes, story coordinates only
  components/StoryPreview.tsx    scales StoryScene to the screen
  components/PolaroidCard.tsx
  components/TextCard.tsx
  components/Controls.tsx
```

## Data model

```ts
type Photo = {
  id: string;
  image: HTMLCanvasElement; // square, at most 600 x 600
  caption: string;
};

type Placement = {
  photoId: string;
  x: number;        // card center, story coordinates
  y: number;
  rotation: number; // degrees
  scale: number;
};

type Story = {
  photos: Photo[];
  placements: Placement[]; // array order is stacking order, last is on top
  text: string;
  background: string;
  seed: number;
};
```

## Visual spec (story coordinates)

**Photo polaroid at scale 1**

- Card: 272 x 328, white, corner radius 6, soft shadow
- Photo: 232 x 232, inset 20 from the top, left and right
- Caption: centered in the bottom strip, about 48 px, one line, color `#2C2C2C`
- A long caption shrinks to a minimum of 32 px, then ends with an ellipsis

**Center text card**

- Card: 608 x 720, centered at (540, 960), rotated -4 degrees, always on top
- Main area: 536 x 512, inset 36, fill `#FAEEDA`
- Text wraps and shrinks to fit. It must never overflow the card.
- Empty text hides the card, and its slots become available for photos.

**Background**

- Default `#D1D1D1`, with at least four preset colors to choose from

**Safe area**

- Keep the center card's text out of the top and bottom 250 px. Photos may enter that area.

## Layout algorithm

`createLayout(photoIds, seed, hasText): Placement[]` is a pure function. The same input always gives the same output.

1. Create a grid of slots that covers the canvas. At scale 1, use 5 columns x 7 rows, spaced about 236 px horizontally and 280 px vertically.
2. If there is text, remove the slots that the center card would mostly hide.
3. For fewer photos, use fewer slots and increase the card scale so the canvas still looks full.
4. Offset each card by up to 25 px on each axis and rotate it by up to 12 degrees either way.
5. Shuffle the stacking order with the seeded generator.
6. With text present, at least 60% of each photo's area must stay clear of the center card.

Do not use `Math.random()` inside this function.

## Features

### Phase 1: MVP

1. Multi-select photo import with `<input type="file" accept="image/*" multiple>`
2. Respect EXIF orientation, center-crop to a square, and downscale to at most 600 x 600
3. Process photos one at a time and release each original after use
4. Automatic layout as soon as photos load
5. Input for the center text, updating the preview live
6. Shuffle button that sets a new seed
7. Export to PNG

### Phase 2: editing

1. Drag a polaroid to move it
2. Tap to select it and bring it to the front of the photo stack
3. Edit the selected caption, or delete or replace the photo
4. "Fill months" action that sets captions from Jan to Dec in photo order
5. Background color picker
6. Undo and redo for all edits

If the user has moved cards by hand, Shuffle replaces those positions. Undo must restore them.

### Out of scope

Accounts, cloud storage, video, stickers, filters, direct posting to Instagram.

## Export

1. Wait for the fonts with `document.fonts.load(...)`, passing the actual text so the needed subsets load.
2. Render `StoryScene` at 1080 x 1920 with `pixelRatio: 1`, without selection outlines or handles.
3. Create a PNG blob and wrap it in a `File` named `polaroid-story.png`.
4. If `navigator.canShare?.({ files: [file] })` is true, show a Share button that calls `navigator.share`.
5. Always offer Download as well.
6. Prepare the file before the Share tap. Browsers may reject sharing if slow work runs between the tap and the call.
7. Treat `AbortError` from sharing as a cancel, not a failure.

## Errors and edge cases

- **Unreadable file, including HEIC on some browsers:** skip it, keep the others, and name the skipped file in a message.
- **More than 30 photos:** keep the first 30 and tell the user.
- **Arabic text:** use the Arabic font and right-to-left direction.
- **Import in progress:** show a count such as "8 of 24".
- **Export failure:** show an error with a retry button and keep the user's work.

## Accessibility

- Every control has a visible label and a tap target of at least 44 px.
- All controls work with a keyboard and have a visible focus state.
- Provide an HTML list of photos so captions, order and deletion do not depend on the canvas.

## Acceptance criteria

- [ ] Importing 1, 5, 12, 26 and 30 photos gives a full-looking layout.
- [ ] The same photos and seed always produce the same layout.
- [ ] The exported PNG is exactly 1080 x 1920 on screens with a pixel ratio of 1, 2 and 3.
- [ ] The export matches the preview, including fonts, positions and stacking order.
- [ ] Portrait phone photos appear upright.
- [ ] Long center text never leaves its card.
- [ ] Arabic captions are joined correctly and read right to left.
- [ ] One corrupt file does not stop the other photos from importing.
- [ ] No network request contains photo data.
- [ ] There is no horizontal scrolling at 360 px wide.
- [ ] Importing 30 photos of 12 MP each works on a real iPhone and a real Android phone. (Manual check by the owner.)

## Tests

- **Unit:** seeded random generator, `createLayout`, reducer actions, undo and redo
- **End to end:** import generated images, enter text, export, and check that the PNG is 1080 x 1920

## How to work

1. Complete Phase 1 before starting Phase 2.
2. Work in this order: layout function and tests, scene, import, text, export, controls.
3. Commit after each working step.
4. Run type checking, linting, tests and the production build before calling a phase done.
5. At the end of each phase, stop and list what works, what is untested, and any change from this spec.
6. If a requirement is unclear or conflicts with another, ask before choosing.
