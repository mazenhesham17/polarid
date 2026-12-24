import type { Page } from '@playwright/test';

export type TestFile = { name: string; mimeType: string; buffer: Buffer };

/** Draws JPEGs in the browser: the left half in one color, the right half in another. */
async function drawJpegs(page: Page, sizes: [number, number][], colors?: [string, string]) {
  const encoded = await page.evaluate(
    ({ sizes, colors }) =>
      sizes.map(([width, height], i) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No canvas');
        const [left, right] = colors ?? [`hsl(${i * 47} 60% 55%)`, `hsl(${i * 47 + 25} 60% 40%)`];
        context.fillStyle = left;
        context.fillRect(0, 0, width, height);
        context.fillStyle = right;
        context.fillRect(width / 2, 0, width / 2, height);
        return canvas.toDataURL('image/jpeg').split(',')[1];
      }),
    { sizes, colors },
  );
  return encoded.map((data) => Buffer.from(data, 'base64'));
}

export async function photos(page: Page, count: number): Promise<TestFile[]> {
  const sizes = Array.from({ length: count }, (_, i): [number, number] =>
    i % 2 ? [900, 1200] : [1200, 900],
  );
  const buffers = await drawJpegs(page, sizes);
  return buffers.map((buffer, i) => ({ name: `photo-${i}.jpg`, mimeType: 'image/jpeg', buffer }));
}

/**
 * What a phone held upright saves: landscape pixels plus "turn me 90 degrees clockwise".
 * Shown correctly, it is red at the top and blue at the bottom.
 */
export async function portraitPhonePhoto(page: Page): Promise<TestFile> {
  const [jpeg] = await drawJpegs(page, [[1200, 900]], ['#ff0000', '#0000ff']);
  const exif = Buffer.from(
    'ffe1' + '0022' + '457869660000' + // APP1 marker, length, "Exif"
      '4d4d002a00000008' + // big-endian TIFF header
      '0001' + '011200030000000100060000' + // one entry: Orientation = 6
      '00000000',
    'hex',
  );
  return {
    name: 'portrait.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]),
  };
}

export const corrupt: TestFile = {
  name: 'broken.heic',
  mimeType: 'image/heic',
  buffer: Buffer.from('this is not an image'),
};
