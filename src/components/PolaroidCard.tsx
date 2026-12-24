import type Konva from 'konva';
import { Group, Image, Rect, Text } from 'react-konva';
import { cropRect } from '../lib/crop';
import { PHOTO_CARD } from '../lib/dimensions';
import { measureIn, textStyle } from '../lib/fonts';
import { fitLine } from '../lib/text';
import { insideStory } from '../state/storyReducer';
import type { Photo, Placement } from '../types';

const { width, height, radius, inset, photo: photoSize } = PHOTO_CARD;
const STRIP = { y: inset + photoSize, height: height - inset - photoSize };
const CAPTION = { width: photoSize, max: 48, min: 32 };

export type CardEditing = {
  selected: boolean;
  onSelect: () => void;
  onDragStart: () => void;
  onMove: (x: number, y: number) => void;
};

type Props = {
  photo: Photo;
  placement: Placement;
  fontVersion?: number;
  editing?: CardEditing;
};

const keepInside = (event: Konva.KonvaEventObject<DragEvent>) =>
  event.target.position(insideStory(event.target.position()));

export function PolaroidCard({ photo, placement, fontVersion, editing }: Props) {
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
      {...(editing && {
        draggable: true,
        dragDistance: 6, // a slightly shaky tap is still a tap
        onClick: editing.onSelect,
        onTap: editing.onSelect,
        onDragStart: editing.onDragStart,
        onDragMove: keepInside,
        onDragEnd: (event: Konva.KonvaEventObject<DragEvent>) => {
          keepInside(event);
          editing.onMove(event.target.x(), event.target.y());
        },
      })}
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
      <Image
        image={photo.image}
        crop={cropRect(photo.image, photo.crop)}
        x={inset}
        y={inset}
        width={photoSize}
        height={photoSize}
      />
      {photo.caption.trim() !== '' && <Caption key={fontVersion} text={photo.caption} />}
      {editing?.selected && (
        <Rect
          width={width}
          height={height}
          cornerRadius={radius}
          stroke="#2F5D62"
          strokeWidth={4}
          strokeScaleEnabled={false}
          listening={false}
        />
      )}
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
