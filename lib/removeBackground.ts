// Removes a plain background from a clothing photo, using color alone.
// Pure function: takes RGBA pixels, changes their alpha, and says how it went.

export type CutoutCheck = { ok: boolean; reason: "busy background" | "unclear edges" | null };

// Lab is a color space where distance roughly matches how different colors LOOK
function toLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (v: number) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505);
  const y = f(0.2126 * R + 0.7152 * G + 0.0722 * B);
  const z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];

export function removeBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number
): CutoutCheck {
  const n = width * height;
  const lab = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) lab.set(toLab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), i * 3);

  // 1. The background color is the typical color along the photo's edges
  const border: number[] = [];
  for (let x = 0; x < width; x++) border.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) border.push(y * width, y * width + width - 1);
  const bg = [0, 1, 2].map((c) => median(border.map((i) => lab[i * 3 + c])));
  const distance = (i: number) =>
    Math.hypot(lab[i * 3] - bg[0], lab[i * 3 + 1] - bg[1], lab[i * 3 + 2] - bg[2]);

  // 2. Tolerance: noisier or unevenly lit backgrounds need a bigger one
  const spread = median(border.map(distance));
  const tolerance = Math.min(14, Math.max(4, spread * 3));
  const plain = border.filter((i) => distance(i) <= tolerance).length / border.length;
  if (plain < 0.6) return { ok: false, reason: "busy background" };

  // 3. Flood fill from the edges
  const removed = new Uint8Array(n);
  const stack = border.filter((i) => distance(i) <= tolerance);
  for (const i of stack) removed[i] = 1;
  while (stack.length > 0) {
    const i = stack.pop()!;
    const x = i % width;
    for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
      if (j < 0 || j >= n || removed[j] || distance(j) > tolerance) continue;
      removed[j] = 1;
      stack.push(j);
    }
  }

  return finish(data, width, height, removed);
}

// For when another tool (the AI model) already decided which pixels to keep
export function applyMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  keep: (i: number) => boolean
): CutoutCheck {
  const n = width * height;
  // Only erase what connects to the outside, so holes in the mask get filled in
  const removed = new Uint8Array(n);
  const stack: number[] = [];
  const visit = (i: number) => {
    if (removed[i] || keep(i)) return;
    removed[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  while (stack.length > 0) {
    const i = stack.pop()!;
    const x = i % width;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < n - width) visit(i + width);
  }
  return finish(data, width, height, removed);
}

function finish(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  removed: Uint8Array
): CutoutCheck {
  const n = width * height;

  // 4. Keep the big pieces (a pair of shoes is two); drop specks and labels
  const piece = new Int32Array(n);
  const sizes = [0];
  for (let start = 0; start < n; start++) {
    if (removed[start] || piece[start]) continue;
    const id = sizes.length;
    let size = 0;
    const todo = [start];
    piece[start] = id;
    while (todo.length > 0) {
      const i = todo.pop()!;
      size++;
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j < 0 || j >= n || removed[j] || piece[j]) continue;
        piece[j] = id;
        todo.push(j);
      }
    }
    sizes.push(size);
  }
  const biggest = sizes.reduce((a, b) => Math.max(a, b), 0);
  let kept = 0;
  for (let i = 0; i < n; i++) {
    if (!removed[i] && sizes[piece[i]] >= biggest * 0.15) kept++;
    else removed[i] = 1;
  }
  // Almost nothing or almost everything left means the fill leaked or got stuck
  if (kept < n * 0.06 || kept > n * 0.95) return { ok: false, reason: "unclear edges" };

  // Scattered scraps aren't clothing. (A pair of shoes is two similar halves.)
  if (biggest < kept * 0.4) return { ok: false, reason: "unclear edges" };

  // Shave one pixel off: edge pixels are a blend with the background, which
  // would show as a pale halo around dark clothes
  const before = removed.slice();
  for (let i = 0; i < n; i++) {
    const x = i % width;
    const near = [x > 0 ? i - 1 : i, x < width - 1 ? i + 1 : i, i - width, i + width];
    if (near.some((j) => before[j] === 1)) removed[i] = 1;
  }

  // 5. Apply, softening the edge by averaging each pixel with its neighbors
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
          sum += 1 - removed[(y + dy) * width + x + dx];
          count++;
        }
      }
      const i = y * width + x;
      // Never bring removed pixels back, or a background-colored halo appears
      data[i * 4 + 3] = removed[i] ? 0 : Math.round((255 * sum) / count);
    }
  }
  return { ok: true, reason: null };
}
