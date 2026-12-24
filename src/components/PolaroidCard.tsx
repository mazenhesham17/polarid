import { Group, Image, Rect, Text } from 'react-konva';
import { PHOTO_CARD } from '../lib/dimensions';
import { measureIn, textStyle } from '../lib/fonts';
import { fitLine } from '../lib/text';
import type { Photo, Placement } from '../types';

const { width, height, radius, inset, photo: photoSize } = PHOTO_CARD;
const STRIP = { y: inset + photoSize, height: height - inset - photoSize };
const CAPTION = { width: photoSize, max: 48, min: 32 };

export function PolaroidCard({ photo, placement }: { photo: Photo; placement: Placement }) {
  const { x, y, rotation, scale } = placement;
  return (
    <Group
      x={x}
      y={y}
      offsetX={width / 2}
      offsetY={height / 2}
      rotation={rotation}
      scaleX={scale}
      scaleY={scale}
    >
      <Rect
        width={width}
        height={height}
        cornerRadius={radius}
        fill="#FFFFFF"
        shadowColor="#000000"
        shadowOpacity={0.28}
        shadowBlur={16}
        shadowOffsetY={5}
      />
      <Image image={photo.image} x={inset} y={inset} width={photoSize} height={photoSize} />
      {photo.caption.trim() !== '' && <Caption text={photo.caption} />}
    </Group>
  );
}

function Caption({ text }: { text: string }) {
  const { lines, size } = fitLine(text, CAPTION, measureIn(text));
  return (
    <Text
      {...textStyle(text)}
      text={lines[0]}
      fontSize={size}
      y={STRIP.y}
      width={width}
      height={STRIP.height}
      align="center"
      verticalAlign="middle"
      wrap="none"
    />
  );
}
