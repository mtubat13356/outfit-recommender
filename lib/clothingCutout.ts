import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import { getCutout, saveCutout, type Cutout } from "@/lib/photos";
import { applyMask, removeBackground } from "@/lib/removeBackground";

// Labels every pixel: 0 background, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 other.
// Stay on MediaPipe 0.10.x: from 1.0 it sends usage metrics to Google.
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite";
const CLOTHES = 4;
const WORN = 0.02; // this much skin means a person is wearing it

let loading: Promise<ImageSegmenter> | null = null;

function loadSegmenter(): Promise<ImageSegmenter> {
  loading ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    return ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks("/mediapipe"), {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
      runningMode: "IMAGE",
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    });
  })().catch((error) => {
    loading = null; // so trying again really tries again
    throw error;
  });
  return loading;
}

async function labelPixels(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const segmenter = await loadSegmenter();
  try {
    const result = segmenter.segment(canvas);
    try {
      if (result.categoryMask === undefined) throw new Error("No mask");
      return result.categoryMask.getAsUint8Array().slice();
    } finally {
      result.close();
    }
  } catch (error) {
    loading = null; // a crashed engine never recovers
    throw error;
  }
}

async function make(photo: Blob): Promise<Cutout> {
  const image = await createImageBitmap(photo);
  // MediaPipe crashes unless the width is a multiple of 4
  const scale = Math.min(1, 800 / Math.max(image.width, image.height));
  const round4 = (pixels: number) => Math.max(4, Math.round((pixels * scale) / 4) * 4);
  const width = round4(image.width);
  const height = round4(image.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("Canvas unavailable");
  context.drawImage(image, 0, 0, width, height);
  image.close();

  const labels = await labelPixels(canvas);
  const pixels = context.getImageData(0, 0, width, height);
  const skin = labels.filter((label) => label === 2 || label === 3).length / labels.length;

  // Worn by a person: color can't tell skin from cloth, so trust the model.
  // Laid flat: the model often misses it, so trust the plain background.
  const check =
    skin >= WORN
      ? applyMask(pixels.data, width, height, (i) => labels[i] === CLOTHES)
      : removeBackground(pixels.data, width, height);
  if (!check.ok) return { image: null, reason: check.reason ?? "unclear edges" };
  context.putImageData(pixels, 0, 0);

  // Trim the empty space, so the image's edges are the clothing's edges
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let i = 0; i < width * height; i++) {
    if (pixels.data[i * 4 + 3] < 128) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const trimmed = document.createElement("canvas");
  trimmed.width = right - left + 1;
  trimmed.height = bottom - top + 1;
  trimmed.getContext("2d")?.drawImage(canvas, -left, -top);
  const blob = await new Promise<Blob | null>((resolve) => trimmed.toBlob(resolve, "image/png"));
  if (blob === null) throw new Error("No image");
  return { image: blob };
}

// The closet and the wardrobe may ask for the same item at the same moment.
// Jobs run one at a time, and the second request finds the first one's result.
let queue: Promise<unknown> = Promise.resolve();

export function cutOutClothing(id: string, photo: Blob): Promise<Cutout> {
  const job = queue.then(async () => {
    const saved = await getCutout(id);
    if (saved !== undefined) return saved;
    try {
      const cutout = await make(photo);
      await saveCutout(id, cutout).catch(() => {}); // out of space: just redo it next time
      return cutout;
    } catch (error) {
      console.error(error);
      // Not saved, so it's retried next time (e.g. there was no internet)
      return { image: null, reason: "couldn't load the cutout tool" };
    }
  });
  queue = job;
  return job;
}
