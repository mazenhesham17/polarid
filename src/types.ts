/** Which square part of a photo shows in its frame. */
export type Crop = {
  x: number; // center, as a share (0-1) of the photo's width and height
  y: number;
  zoom: number; // 1 is the largest square that fits the photo
};

export type Photo = {
  id: string;
  image: HTMLCanvasElement; // the whole photo, short side at most 600
  crop: Crop;
  caption: string;
};

export type Placement = {
  photoId: string;
  x: number; // card center, story coordinates
  y: number;
  rotation: number; // degrees
  scale: number;
};

export type Story = {
  photos: Photo[];
  placements: Placement[]; // array order is stacking order, last is on top
  text: string;
  background: string;
  seed: number;
  /** True once a card was dragged: from then on only Shuffle moves cards. */
  handPlaced: boolean;
};
