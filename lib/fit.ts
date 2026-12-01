import type { Category } from "@/data/clothing";
import type { Joint, Point } from "@/lib/me";

// What the cutout looks like, measured from its pixels. All in cutout pixels.
export type Shape = {
  width: number;
  height: number;
  shoulderRow: number; // first row wide enough to be the shoulders or waistband
  centerX: number; // middle of that row
  bodyWidth: number; // width of the piece in the middle, halfway down (no sleeves)
  hem: number; // lowest row in the middle columns
  pair: boolean; // two separate halves, like a photo of both shoes
};

// alpha is one number per pixel, 0 = transparent
export function measure(alpha: ArrayLike<number>, width: number, height: number): Shape {
  const solid = (x: number, y: number) => alpha[y * width + x] > 127;
  const span = (y: number): [number, number] | null => {
    let left = -1;
    let right = -1;
    for (let x = 0; x < width; x++) {
      if (!solid(x, y)) continue;
      if (left < 0) left = x;
      right = x;
    }
    return left < 0 ? null : [left, right];
  };

  const mid = Math.floor(width / 2);
  let hem = height - 1;
  while (hem > 0 && !solid(mid, hem)) hem--;

  // Walk outwards from the middle, stopping at the gap before a sleeve
  const row = Math.floor(hem * 0.55);
  let left = mid;
  let right = mid;
  while (left > 0 && solid(left - 1, row)) left--;
  while (right < width - 1 && solid(right + 1, row)) right++;
  const bodyWidth = right > left ? right - left + 1 : width;

  let shoulderRow = 0;
  let centerX = width / 2;
  for (let y = 0; y < height; y++) {
    const s = span(y);
    if (s !== null && s[1] - s[0] + 1 >= bodyWidth * 0.7) {
      shoulderRow = y;
      centerX = (s[0] + s[1]) / 2;
      break;
    }
  }

  let pair = false;
  for (let x = Math.floor(width * 0.35); x < width * 0.65 && !pair; x++) {
    pair = true;
    for (let y = 0; y < height && pair; y++) if (solid(x, y)) pair = false;
  }
  return { width, height, shoulderRow, centerX, bodyWidth, hem, pair };
}

// Where to draw the cutout, in the body photo's pixels
export type Placement = { x: number; y: number; width: number; height: number; mirror: boolean };

// The user's correction. Moves are in shoulder-widths, so they still make
// sense if the body photo is replaced by one of a different size.
export type Adjust = { dx: number; dy: number; scale: number };
export const NO_ADJUST: Adjust = { dx: 0, dy: 0, scale: 1 };

const average = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function shoulderWidth(points: Record<Joint, Point>): number {
  return Math.max(1, gap(points.leftShoulder, points.rightShoulder));
}

// How much wider than the shoulder joints, and longer than the torso, each layer is
const LAYER = {
  top: { wide: 1.2, long: 1.15 },
  sweatshirt: { wide: 1.4, long: 1.25 },
  jacket: { wide: 1.5, long: 1.28 },
};

export function place(
  category: Category,
  shape: Shape,
  points: Record<Joint, Point>,
  adjust: Adjust = NO_ADJUST
): Placement[] {
  const unit = shoulderWidth(points);
  const shoulders = average(points.leftShoulder, points.rightShoulder);
  const hips = average(points.leftHip, points.rightHip);
  const ankles = average(points.leftAnkle, points.rightAnkle);
  const torso = Math.max(1, hips.y - shoulders.y);

  // Scale so that cutout point (ax, ay) lands on the body at (bx, by)
  const pin = (scale: number, ax: number, ay: number, bx: number, by: number, mirror = false) => {
    const s = scale * adjust.scale;
    return {
      x: bx - ax * s + adjust.dx * unit,
      y: by - ay * s + adjust.dy * unit,
      width: shape.width * s,
      height: shape.height * s,
      mirror,
    };
  };

  if (category === "bottom") {
    const waist = hips.y - torso * 0.2;
    const long = shape.height > shape.width * 1.4;
    const hipWidth = Math.max(gap(points.leftHip, points.rightHip) * 2.1, unit * 1.2);
    const scale = long
      ? (ankles.y - waist) / shape.height // jeans: waist to ankle
      : hipWidth / shape.width; // shorts and skirts: across the hips
    return [pin(scale, shape.width / 2, 0, hips.x, waist)];
  }

  if (category === "shoes") {
    if (shape.pair) {
      const scale = (gap(points.leftAnkle, points.rightAnkle) + unit * 0.45) / shape.width;
      return [pin(scale, shape.width / 2, shape.height * 0.4, ankles.x, ankles.y + unit * 0.2)];
    }
    // One shoe in the photo: use it for both feet, flipping one
    const scale = (unit * 0.6) / shape.width;
    return [points.rightAnkle, points.leftAnkle].map((ankle, i) =>
      pin(scale, shape.width / 2, shape.height * 0.4, ankle.x, ankle.y + unit * 0.2, i === 0)
    );
  }

  // Tops, sweatshirts, jackets: balance fitting the width and the length
  const { wide, long } = LAYER[category];
  const byWidth = (unit * wide) / shape.bodyWidth;
  const byLength = (torso * long) / Math.max(1, shape.hem - shape.shoulderRow);
  const scale = Math.sqrt(byWidth * byLength);
  return [pin(scale, shape.centerX, shape.shoulderRow, shoulders.x, shoulders.y - torso * 0.12)];
}
