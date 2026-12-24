import { expect, test, type Page } from '@playwright/test';
import { choose, differenceFromPreview, download, pixel, preview } from './helpers';
import { corrupt, photos, portraitPhonePhoto } from './images';

const undo = (page: Page) => page.getByRole('button', { name: 'Undo' });
const redo = (page: Page) => page.getByRole('button', { name: 'Redo' });
const captions = (page: Page) =>
  page.getByLabel(/^Photo \d+ caption$/).evaluateAll((fields) =>
    fields.map((field) => (field as HTMLInputElement).value),
  );

/** Page position of a point in story coordinates. */
async function onPage(page: Page, x: number, y: number) {
  await page.evaluate(() => window.scrollTo(0, 0)); // filling a field may have scrolled down
  const box = await preview(page).boundingBox();
  if (!box) throw new Error('No preview');
  if (box.y < 0) throw new Error('The preview is scrolled out of view');
  return { x: box.x + (x * box.width) / 1080, y: box.y + (y * box.height) / 1920 };
}

/** The preview's pixels, once it has stopped changing. */
async function picture(page: Page): Promise<string> {
  const read = () =>
    page.evaluate(
      () =>
        new Promise<string>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              resolve(document.querySelector<HTMLCanvasElement>('.preview canvas')?.toDataURL() ?? ''),
            ),
          ),
        ),
    );
  let last = await read();
  for (;;) {
    const next = await read();
    if (next === last) return next;
    last = next;
  }
}

async function start(page: Page, count: number) {
  await page.goto('/');
  await choose(page, await photos(page, count));
  await expect(preview(page)).toHaveAccessibleName(new RegExp(`with ${count} photo`));
}

test('dragging moves a photo, and undo brings it back after a shuffle', async ({ page }) => {
  await page.goto('/');
  await choose(page, [await portraitPhonePhoto(page)]); // red above blue
  await expect(preview(page)).toHaveAccessibleName(/1 photo/);
  const before = await picture(page);

  const from = await onPage(page, 540, 900);
  const to = await onPage(page, 540, 1500);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByLabel('Caption for photo 1')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  const moved = await picture(page);
  expect(moved).not.toBe(before);

  await page.getByRole('button', { name: 'Shuffle' }).click();
  expect(await picture(page)).not.toBe(moved);
  await undo(page).click();
  expect(await picture(page)).toBe(moved);

  // 1080 was blue before the drag; the red half has moved down onto it.
  const png = await download(page);
  const [red, , blue] = await pixel(page, png, 540, 1200);
  expect(red).toBeGreaterThan(200);
  expect(blue).toBeLessThan(50);
  expect(await differenceFromPreview(page, png)).toBeLessThan(4);

  await undo(page).click();
  expect(await picture(page)).toBe(before);
  await page.keyboard.press('Control+Shift+Z');
  expect(await picture(page)).toBe(moved);
});

test('a photo dragged off the edge can still be grabbed', async ({ page }) => {
  await start(page, 1);
  const drag = async (fromX: number, toX: number) => {
    const from = await onPage(page, fromX, 960);
    const to = await onPage(page, toX, 960);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
  };
  await drag(540, -900);
  await page.getByRole('button', { name: 'Done' }).click();
  const atEdge = await picture(page);
  // Again to the same edge: the card must not get stuck outside.
  await drag(100, -1200);
  await page.getByRole('button', { name: 'Done' }).click();
  expect(await picture(page)).toBe(atEdge);
  await drag(100, 600);
  await page.getByRole('button', { name: 'Done' }).click();
  expect(await picture(page)).not.toBe(atEdge);
});

for (const moment of ['before', 'after'] as const) {
  test(`a font arriving just ${moment} a drag starts does not cancel it`, async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\.woff2?$/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto('/');
    await choose(page, [await portraitPhonePhoto(page)]); // red above blue
    await expect(preview(page)).toHaveAccessibleName(/1 photo/);
    const from = await onPage(page, 540, 900);
    const to = await onPage(page, 540, 1500);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    if (moment === 'after') await page.mouse.move(from.x, from.y + 20, { steps: 3 });

    const loaded = page.evaluate(
      () => new Promise((resolve) => document.fonts.addEventListener('loadingdone', resolve)),
    );
    release();
    await loaded;
    await picture(page); // lets the story redraw with the new font
    await page.mouse.move(to.x, to.y, { steps: 3 });
    await page.mouse.up();
    await expect(page.getByLabel('Caption for photo 1')).toBeVisible();
    const [red, , blue] = await pixel(page, await previewPng(page), 540, 1200);
    expect(red).toBeGreaterThan(200);
    expect(blue).toBeLessThan(50);
  });
}

test('tapping selects a photo; the outline is not exported', async ({ page }) => {
  await start(page, 5);
  const outlinePixels = (source: string) =>
    page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No canvas');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 0x2f && data[i + 1] === 0x5d && data[i + 2] === 0x62) count++;
      }
      return count;
    }, source);

  const spot = await onPage(page, 300, 400);
  await page.mouse.click(spot.x, spot.y);
  await expect(page.getByRole('region', { name: 'Selected photo' })).toBeVisible();
  expect(await outlinePixels(await picture(page))).toBeGreaterThan(50);
  const png = await download(page);
  expect(await outlinePixels(`data:image/png;base64,${png.toString('base64')}`)).toBe(0);

  // The center card is not a photo; tapping it clears the selection.
  await page.getByRole('textbox', { name: 'Center text' }).fill('Hi');
  const center = await onPage(page, 540, 960);
  await page.mouse.click(center.x, center.y);
  await expect(page.getByRole('region', { name: 'Selected photo' })).toBeHidden();
});

test('captions, order and deletion work from the list', async ({ page }) => {
  await start(page, 14);
  await page.getByText('Photos and captions (14)').click();
  const blank = await picture(page);

  await page.getByLabel('Photo 14 caption').fill('صيف القاهرة');
  await expect.poll(() => picture(page)).not.toBe(blank);
  await page.getByRole('button', { name: 'Fill months' }).click();
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  expect(await captions(page)).toEqual([...months, '', 'صيف القاهرة']);

  await page.getByRole('button', { name: 'Later: photo 1', exact: true }).click();
  expect((await captions(page)).slice(0, 2)).toEqual(['Feb', 'Jan']);

  await page.getByRole('button', { name: 'Delete photo 3' }).click();
  await expect(preview(page)).toHaveAccessibleName(/13 photos/);
  await expect(undo(page)).toBeFocused();
  await undo(page).click();
  await undo(page).click();
  await undo(page).click();
  expect(await captions(page)).toEqual([...Array(13).fill(''), 'صيف القاهرة']);
  await undo(page).click();
  expect(await picture(page)).toBe(blank);

  for (let i = 0; i < 4; i++) await redo(page).click();
  await expect(redo(page)).toBeDisabled();
  await expect(preview(page)).toHaveAccessibleName(/13 photos/);
  expect(await differenceFromPreview(page, await download(page))).toBeLessThan(4);
});

test('a selected photo can be captioned, replaced and deleted', async ({ page }) => {
  await start(page, 1);
  const center = await onPage(page, 540, 900);
  await page.mouse.click(center.x, center.y);
  await page.getByLabel('Caption for photo 1').fill('Beach');

  const replace = page.locator('.selected input[type=file]');
  await replace.setInputFiles(corrupt);
  await expect(page.getByRole('status')).toContainText('broken.heic');
  await replace.setInputFiles(await portraitPhonePhoto(page));
  await expect.poll(async () => pixel(page, await previewPng(page), 540, 600)).toEqual([254, 0, 0, 255]);
  await expect(page.getByLabel('Caption for photo 1')).toHaveValue('Beach');

  await page.locator('.selected').getByRole('button', { name: 'Delete' }).click();
  await expect(preview(page)).toHaveAccessibleName('Story preview with 0 photos');
  await undo(page).click();
  await expect(page.getByLabel('Caption for photo 1')).toHaveValue('Beach');
});

/** The preview scaled up to story size. */
async function previewPng(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const source = document.querySelector<HTMLCanvasElement>('.preview canvas');
    if (source) canvas.getContext('2d')?.drawImage(source, 0, 0, 1080, 1920);
    return canvas.toDataURL();
  });
  return Buffer.from(url.split(',')[1], 'base64');
}

test('a photo can be moved and zoomed inside its frame', async ({ page }) => {
  await page.goto('/');
  await choose(page, [await portraitPhonePhoto(page)]); // 900 x 1200, red above blue
  await page.getByText('Photos and captions (1)').click();
  await page.getByRole('button', { name: 'Select photo 1' }).click();
  const before = await picture(page);
  await page.getByRole('button', { name: 'Adjust photo' }).click();

  const frame = page.getByLabel(/^Photo position/);
  await frame.scrollIntoViewIfNeeded();
  const box = await frame.boundingBox();
  if (!box) throw new Error('No frame');
  // Where red turns into blue, as a share of the frame's height.
  const edge = () =>
    frame.evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas.getContext('2d')?.getImageData(280, 0, 1, 560).data ?? [];
      let y = 0;
      while (y < 560 && data[y * 4] > 128) y++;
      return y / 560;
    });
  expect(await edge()).toBeCloseTo(0.5, 1);

  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(middle.x, middle.y);
  await page.mouse.down();
  await page.mouse.move(middle.x, middle.y + box.height * 0.1, { steps: 4 });
  await expect.poll(edge).toBeCloseTo(0.6, 1);
  // The photo stops at its own edge, which is a sixth of the frame away.
  await page.mouse.move(middle.x, middle.y + box.height * 2, { steps: 4 });
  await page.mouse.up();
  await expect.poll(edge).toBeCloseTo(2 / 3, 1);
  const dragged = await picture(page);
  expect(dragged).not.toBe(before);

  // Zoomed in on the top, only red is left, in the export as well.
  await page.getByLabel('Zoom').fill('4');
  for (let i = 0; i < 20; i++) await frame.press('ArrowDown');
  await expect.poll(edge).toBe(1);
  const png = await download(page);
  const [red, , blue] = await pixel(page, png, 540, 1080);
  expect(red).toBeGreaterThan(200);
  expect(blue).toBeLessThan(50);
  await page.getByRole('button', { name: 'Reset position' }).click();
  expect(await picture(page)).toBe(before);

  while (await undo(page).isEnabled()) {
    await undo(page).click();
    if ((await picture(page)) === dragged) break;
  }
  expect(await picture(page)).toBe(dragged);
  await undo(page).click(); // the whole drag is one step
  expect(await picture(page)).toBe(before);
});

test('the background color reaches the export and can be undone', async ({ page }) => {
  await start(page, 1);
  await page.getByText('Charcoal').click();
  expect(await pixel(page, await download(page), 10, 1900)).toEqual([0x3a, 0x3a, 0x3a, 255]);
  await undo(page).click();
  await expect(page.getByRole('radio', { name: 'Gray' })).toBeChecked();
});

test('typing is one undo step, apart from other fields', async ({ page }) => {
  await start(page, 1);
  await page.getByRole('textbox', { name: 'Center text' }).pressSequentially('Hello there');
  await undo(page).click();
  await expect(page.getByRole('textbox', { name: 'Center text' })).toHaveValue('');
  await redo(page).click();
  await expect(page.getByRole('textbox', { name: 'Center text' })).toHaveValue('Hello there');
});

test('no horizontal scrolling with every panel open', async ({ page }) => {
  await start(page, 30);
  await page.getByText('Photos and captions (30)').click();
  await page.getByRole('button', { name: 'Select photo 30' }).click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true });

  test('a finger can tap and drag photos', async ({ page }) => {
    await start(page, 1);
    const center = await onPage(page, 540, 900);
    await page.touchscreen.tap(center.x, center.y);
    await expect(page.getByLabel('Caption for photo 1')).toBeVisible();
    const before = await picture(page);

    const target = await onPage(page, 540, 1500);
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [center] });
    for (let i = 1; i <= 6; i++) {
      const y = center.y + ((target.y - center.y) * i) / 6;
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: center.x, y }],
      });
    }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    expect(await picture(page)).not.toBe(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await undo(page).click();
    expect(await picture(page)).toBe(before);
  });

  test('two fingers zoom a photo inside its frame', async ({ page }) => {
    await start(page, 1);
    const center = await onPage(page, 540, 900);
    await page.touchscreen.tap(center.x, center.y);
    await page.getByRole('button', { name: 'Adjust photo' }).click();
    const frame = page.getByLabel(/^Photo position/);
    await frame.scrollIntoViewIfNeeded();
    const box = await frame.boundingBox();
    if (!box) throw new Error('No frame');
    const fingers = (spread: number) =>
      [-1, 1].map((side, id) => ({
        id,
        x: box.x + box.width * (0.5 + side * spread),
        y: box.y + box.height / 2,
      }));
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', spread?: number) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: spread === undefined ? [] : fingers(spread),
      });
    await send('touchStart', 0.1);
    for (const spread of [0.13, 0.16, 0.2]) await send('touchMove', spread);
    await send('touchEnd');
    await expect
      .poll(async () => Number(await page.getByLabel('Zoom').inputValue()))
      .toBeCloseTo(2, 1);
    await undo(page).click();
    await expect(page.getByLabel('Zoom')).toHaveValue('1');
  });
});
