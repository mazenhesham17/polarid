import { Group, Rect, Text } from 'react-konva';
import { TEXT_CARD } from '../lib/dimensions';
import { measureIn, textStyle } from '../lib/fonts';
import { directionOf, fitBlock } from '../lib/text';

const { x, y, width, height, rotation, inset, areaWidth, areaHeight } = TEXT_CARD;
const PADDING = 32;

export function TextCard({ text, onTap }: { text: string; onTap?: () => void }) {
  // Aref Ruqaa's strokes reach much further above and below the line than Caveat's.
  const lineHeight = directionOf(text) === 'rtl' ? 1.5 : 1.05;
  const { lines, size } = fitBlock(
    text,
    {
      width: areaWidth - 2 * PADDING,
      height: areaHeight - 2 * PADDING,
      max: 132,
      min: 28,
      lineHeight,
    },
    measureIn(text),
  );
  const blockHeight = lines.length * size * lineHeight;

  return (
    <Group
      x={x}
      y={y}
      offsetX={width / 2}
      offsetY={height / 2}
      rotation={rotation}
      onClick={onTap}
      onTap={onTap}
    >
      <Rect
        width={width}
        height={height}
        preventDefault={false}
        cornerRadius={8}
        fill="#FFFFFF"
        shadowColor="#000000"
        shadowOpacity={0.35}
        shadowBlur={32}
        shadowOffsetY={10}
      />
      <Rect x={inset} y={inset} width={areaWidth} height={areaHeight} fill="#FAEEDA" listening={false} />
      {/* Lines are already wrapped; the full card width keeps Konva from wrapping again. */}
      <Text
        {...textStyle(text)}
        text={lines.join('\n')}
        fontSize={size}
        lineHeight={lineHeight}
        y={inset + (areaHeight - blockHeight) / 2}
        width={width}
        align="center"
        wrap="none"
        listening={false}
      />
    </Group>
  );
}
