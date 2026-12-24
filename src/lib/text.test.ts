import { describe, expect, it } from 'vitest';
import { directionOf, fitBlock, fitLine, type Measure } from './text';

/** Every character is half as wide as the font size. */
const measure: Measure = (line, size) => (Array.from(line).length * size) / 2;

describe('directionOf', () => {
  it.each([
    ['Hello', 'ltr'],
    ['مرحبا', 'rtl'],
    ['2026 صيف', 'rtl'],
    ['Cairo القاهرة', 'ltr'],
    ['123', 'ltr'],
    ['', 'ltr'],
  ])('%s is %s', (text, direction) => {
    expect(directionOf(text)).toBe(direction);
  });
});

describe('fitLine', () => {
  const box = { width: 232, max: 48, min: 32 };

  it('keeps short captions at full size', () => {
    expect(fitLine('Summer', box, measure)).toEqual({ lines: ['Summer'], size: 48 });
  });

  it('shrinks longer captions', () => {
    const { lines, size } = fitLine('Summer 2026', box, measure);
    expect(lines).toEqual(['Summer 2026']);
    expect(size).toBe(42);
  });

  it('ends with an ellipsis at the smallest size', () => {
    const { lines, size } = fitLine('A very long caption indeed', box, measure);
    expect(size).toBe(32);
    expect(lines[0]).toBe('A very long c…');
    expect(measure(lines[0], size)).toBeLessThanOrEqual(232);
  });
});

describe('fitBlock', () => {
  const box = { width: 480, height: 456, max: 120, min: 28, lineHeight: 1.1 };
  const expectInside = (text: string) => {
    const fitted = fitBlock(text, box, measure);
    for (const line of fitted.lines) {
      expect(measure(line, fitted.size)).toBeLessThanOrEqual(box.width);
    }
    expect(fitted.lines.length * fitted.size * box.lineHeight).toBeLessThanOrEqual(box.height);
    return fitted;
  };

  it('uses the largest size for short text', () => {
    expect(expectInside('Hi')).toEqual({ lines: ['Hi'], size: 120 });
  });

  it('wraps between words and keeps every word', () => {
    const text = 'The best summer we ever had together';
    expect(expectInside(text).lines.join(' ')).toBe(text);
  });

  it('keeps line breaks typed by the user', () => {
    expect(expectInside('One\n\nTwo').lines).toEqual(['One', '', 'Two']);
  });

  it('shrinks rather than breaking a long word', () => {
    expect(expectInside('Donaudampfschifffahrt').lines).toEqual(['Donaudampfschifffahrt']);
  });

  it('never overflows, whatever the text', () => {
    expectInside('x'.repeat(2000));
    expectInside('\n'.repeat(50) + 'a' + '\n'.repeat(50) + 'b');
    const cut = expectInside('many words '.repeat(300));
    expect(cut.lines.at(-1)).toMatch(/…$/);
  });
});
