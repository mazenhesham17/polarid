export type Photo = {
  id: string;
  image: HTMLCanvasElement; // square, at most 600 x 600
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
