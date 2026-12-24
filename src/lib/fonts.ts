import { directionOf, type Measure } from './text';

const WEIGHT = 700;

/**
 * Arabic glyphs always come from Aref Ruqaa. In right-to-left text it also draws
 * any Latin letters, so that one line keeps one hand.
 */
function familyFor(text: string): string {
  return directionOf(text) === 'rtl'
    ? '"Aref Ruqaa", Caveat, cursive'
    : 'Caveat, "Aref Ruqaa", cursive';
}

/** Attributes for a Konva Text node. */
export function textStyle(text: string) {
  return {
    fontFamily: familyFor(text),
    fontStyle: String(WEIGHT),
    direction: directionOf(text),
    fill: '#2C2C2C',
  };
}

/** Loads the font files that these texts need. Rejects if one cannot be loaded. */
export async function loadFonts(texts: string[]): Promise<void> {
  await Promise.all(
    texts
      .filter((text) => text.trim() !== '')
      .map((text) => document.fonts.load(`${WEIGHT} 48px ${familyFor(text)}`, text + '…')),
  );
}

let context: CanvasRenderingContext2D | null = null;

export function measureIn(text: string): Measure {
  context ??= document.createElement('canvas').getContext('2d');
  const family = familyFor(text);
  const direction = directionOf(text);
  return (line, size) => {
    if (!context) throw new Error('Canvas is not available');
    context.font = `${WEIGHT} ${size}px ${family}`;
    context.direction = direction;
    return context.measureText(line).width;
  };
}
