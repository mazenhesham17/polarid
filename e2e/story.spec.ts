import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { corrupt, photos, portraitPhonePhoto, type TestFile } from './images';

const preview = (page: Page) => page.getByRole('img', { name: /^Story preview/ });

async function choose(page: Page, files: TestFile[]) {
  await page.locator('input[type=file]').setInputFiles(files);
}

async function download(page: Page): Promise<Buffer> {
  await page.getByRole('button', { name: 'Create image' }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download' }).click(),
  ]);
  expect(file.suggestedFilename()).toBe('polaroid-story.png');
  return readFile(await file.path());
}

function pngSize(png: Buffer) {
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** Mean difference per color channel (0-255) between the preview and a PNG. */
function differenceFromPreview(page: Page, png: Buffer) {
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.querySelector<HTMLCanvasElement>('.preview canvas');
    if (!canvas) throw new Error('No preview');
    const pixels = [image, canvas].map((source) => {
      const small = document.createElement('canvas');
      small.width = 180;
      small.height = 320;
      const context = small.getContext('2d');
      if (!context) throw new Error('No canvas');
      context.imageSmoothingQuality = 'high';
      context.drawImage(source, 0, 0, 180, 320);
      return context.getImageData(0, 0, 180, 320).data;
    });
    return pixels[0].reduce((sum, v, i) => sum + Math.abs(v - pixels[1][i]), 0) / pixels[0].length;
  }, png.toString('base64'));
}

function pixel(page: Page, png: Buffer, x: number, y: number) {
  return page.evaluate(
    async ({ data, x, y }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No canvas');
      context.drawImage(image, 0, 0);
      return Array.from(context.getImageData(x, y, 1, 1).data);
    },
    { data: png.toString('base64'), x, y },
  );
}

test('photos and text become a 1080 x 1920 PNG that matches the preview', async ({ page }) => {
  const outgoing: string[] = [];
  page.on('request', (request) => {
    const local = /^(blob|data):/.test(request.url());
    const plain = request.method() === 'GET' && request.url().startsWith('http://localhost:4173/');
    if (!local && (!plain || request.url().includes('?'))) outgoing.push(request.url());
  });
  page.on('websocket', (socket) => outgoing.push(socket.url()));

  await page.goto('/');
  const files = await photos(page, 12);
  await choose(page, [...files.slice(0, 5), corrupt, ...files.slice(5)]);
  await expect(preview(page)).toHaveAccessibleName('Story preview with 12 photos');
  await expect(page.getByRole('status')).toContainText('broken.heic');

  await page.getByLabel('Center text').fill('Our summer\nصيف القاهرة');
  await expect(preview(page)).toHaveAccessibleName(/Our summer/);

  const png = await download(page);
  expect(pngSize(png)).toEqual({ width: 1080, height: 1920 });
  expect(await differenceFromPreview(page, png)).toBeLessThan(4);

  // The comparison does notice a different layout, and an edit outdates the export.
  await page.getByRole('button', { name: 'Shuffle' }).click();
  await expect(page.getByRole('link', { name: 'Download' })).toBeHidden();
  await expect.poll(() => differenceFromPreview(page, png)).toBeGreaterThan(15);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
  expect(outgoing).toEqual([]);
});

test('a portrait phone photo is upright', async ({ page }) => {
  await page.goto('/');
  await choose(page, [await portraitPhonePhoto(page)]);
  await expect(preview(page)).toHaveAccessibleName('Story preview with 1 photo');
  const png = await download(page);
  const [topRed, , topBlue] = await pixel(page, png, 540, 600);
  const [bottomRed, , bottomBlue] = await pixel(page, png, 540, 1080);
  expect(topRed).toBeGreaterThan(200);
  expect(topBlue).toBeLessThan(50);
  expect(bottomBlue).toBeGreaterThan(200);
  expect(bottomRed).toBeLessThan(50);
});

test('keeps the first 30 photos and says so', async ({ page }) => {
  await page.goto('/');
  await choose(page, await photos(page, 33));
  await expect(page.getByRole('status')).toContainText(/Adding photo \d+ of 33/);
  await expect(preview(page)).toHaveAccessibleName('Story preview with 30 photos');
  await expect(page.getByRole('status')).toContainText('the last 3 were left out');
  await page.getByLabel('Center text').fill('Thirty');
  expect(pngSize(await download(page))).toEqual({ width: 1080, height: 1920 });
});

test('a failed export can be retried without losing work', async ({ page }) => {
  await page.goto('/');
  await choose(page, await photos(page, 2));
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (callback) {
      HTMLCanvasElement.prototype.toBlob = original;
      callback(null);
    };
  });
  await page.getByRole('button', { name: 'Create image' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be created');
  await expect(preview(page)).toHaveAccessibleName('Story preview with 2 photos');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('link', { name: 'Download' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeEmpty();
});

test('shares the prepared file and treats cancelling as normal', async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = [];
    let failure = 'AbortError';
    Object.assign(window, { shareCalls: calls, failShareWith: (name: string) => (failure = name) });
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      const file = data?.files?.[0];
      calls.push(`${file?.name} ${file?.type} ${navigator.userActivation.isActive}`);
      throw new DOMException('', failure);
    };
  });
  await page.goto('/');
  await choose(page, await photos(page, 1));
  await page.getByRole('button', { name: 'Create image' }).click();
  await expect(page.getByRole('link', { name: 'Download' })).toBeVisible();

  await page.getByRole('button', { name: 'Share' }).click();
  expect(await page.evaluate('shareCalls')).toEqual(['polaroid-story.png image/png true']);
  await expect(page.getByRole('alert')).toBeEmpty();

  await page.evaluate('failShareWith("NotAllowedError")');
  await page.getByRole('button', { name: 'Share' }).click();
  await expect(page.getByRole('alert')).toContainText('Download the image instead');
});

test('every control works from the keyboard and is easy to tap', async ({ page }) => {
  await page.goto('/');
  await choose(page, await photos(page, 1));
  await expect(preview(page)).toHaveAccessibleName('Story preview with 1 photo');

  await page.keyboard.press('Tab');
  await expect(page.locator('input[type=file]')).toBeFocused();
  await expect(page.locator('label.button')).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Shuffle' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Center text')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('link', { name: 'Download' })).toBeVisible();

  for (const control of await page.locator('.button, textarea').all()) {
    const box = await control.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
});
