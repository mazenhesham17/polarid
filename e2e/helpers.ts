import { readFile } from 'node:fs/promises';
import { expect, type Page } from '@playwright/test';
import type { TestFile } from './images';

export const preview = (page: Page) => page.getByRole('img', { name: /^Story preview/ });

export async function choose(page: Page, files: TestFile[]) {
  await page.locator('input[type=file]').setInputFiles(files);
}

export async function download(page: Page): Promise<Buffer> {
  await page.getByRole('button', { name: 'Create image' }).click();
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download' }).click(),
  ]);
  expect(file.suggestedFilename()).toBe('polaroid-story.png');
  return readFile(await file.path());
}

export function pngSize(png: Buffer) {
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

/** Mean difference per color channel (0-255) between the preview and a PNG. */
export function differenceFromPreview(page: Page, png: Buffer) {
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

export function pixel(page: Page, png: Buffer, x: number, y: number) {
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
