/** Width in px of a single line at a font size. */
export type Measure = (line: string, size: number) => number;

export type FittedText = { lines: string[]; size: number };

const ELLIPSIS = '…';
const LETTER = /\p{L}/u;
const RTL_LETTER = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;

/** Direction of the first letter, like dir="auto" in HTML. */
export function directionOf(text: string): 'ltr' | 'rtl' {
  const first = LETTER.exec(text);
  return first && RTL_LETTER.test(first[0]) ? 'rtl' : 'ltr';
}

/** Splits into what a reader sees as characters, so emoji and accents stay whole. */
function graphemes(text: string): string[] {
  if (!('Segmenter' in Intl)) return Array.from(text);
  return Array.from(new Intl.Segmenter().segment(text), (part) => part.segment);
}

/** Shortens a line until it fits with an ellipsis at its end. */
function truncate(line: string, fits: (line: string) => boolean): string {
  const parts = graphemes(line);
  while (parts.length > 0) {
    const shorter = parts.join('').trimEnd() + ELLIPSIS;
    if (fits(shorter)) return shorter;
    parts.pop();
  }
  return ELLIPSIS;
}

/** One line that shrinks from max to min size, then ends with an ellipsis. */
export function fitLine(
  text: string,
  box: { width: number; max: number; min: number },
  measure: Measure,
): FittedText {
  const line = text.trim().replace(/\s+/g, ' ');
  for (let size = box.max; size >= box.min; size--) {
    if (measure(line, size) <= box.width) return { lines: [line], size };
  }
  const fits = (candidate: string) => measure(candidate, box.min) <= box.width;
  return { lines: [truncate(line, fits)], size: box.min };
}

/**
 * Wraps text and picks the largest size at which it fits the box. Words are only
 * broken, and the end only cut off, when the text does not fit at the smallest size.
 */
export function fitBlock(
  text: string,
  box: { width: number; height: number; max: number; min: number; lineHeight: number },
  measure: Measure,
): FittedText {
  const source = text.trim();
  for (let size = box.max; size >= box.min; size -= 2) {
    const fits = (line: string) => measure(line, size) <= box.width;
    const lines = wrap(source, fits);
    if (lines.length * size * box.lineHeight <= box.height && lines.every(fits)) {
      return { lines, size };
    }
  }

  const fits = (line: string) => measure(line, box.min) <= box.width;
  const lines = wrap(source, fits).flatMap((line) => (fits(line) ? [line] : breakWord(line, fits)));
  const room = Math.floor(box.height / (box.min * box.lineHeight));
  if (lines.length > room) {
    lines.length = room;
    lines[room - 1] = truncate(lines[room - 1], fits);
  }
  return { lines, size: box.min };
}

function wrap(text: string, fits: (line: string) => boolean): string[] {
  return text.split(/\r?\n/).flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const longer = line ? `${line} ${word}` : word;
      if (line && !fits(longer)) {
        lines.push(line);
        line = word;
      } else {
        line = longer;
      }
    }
    return [...lines, line];
  });
}

function breakWord(word: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  let line = '';
  for (const part of graphemes(word)) {
    if (line && !fits(line + part)) {
      lines.push(line);
      line = part;
    } else {
      line += part;
    }
  }
  return [...lines, line];
}
