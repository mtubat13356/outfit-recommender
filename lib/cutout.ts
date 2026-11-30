import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { JOINTS, type Joint, type Me, type Point } from "@/lib/me";

// Stay on MediaPipe 0.10.x: from 1.0 it sends usage metrics to Google.
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";
const MAX_SIDE = 1000; // pixels

// An error whose message is meant for the user
export class PhotoProblem extends Error {}

let loading: Promise<PoseLandmarker> | null = null;

function loadPose(): Promise<PoseLandmarker> {
  loading ??= (async () => {
    // import() downloads the library only when someone uploads a photo
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks("/mediapipe");
    return PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
      runningMode: "IMAGE",
      numPoses: 1,
      outputSegmentationMasks: true,
    });
  })().catch((error) => {
    loading = null; // so trying again really tries again
    throw error;
  });
  return loading;
}

export async function cutOut(file: Blob): Promise<{ me: Me; warning: string | null }> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new PhotoProblem("Couldn't read that photo. Try a JPEG or PNG.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  // MediaPipe crashes unless the width is a multiple of 4, so round to one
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

  const pose = await loadPose();
  let result;
  try {
    result = pose.detect(canvas);
  } catch (error) {
    loading = null; // a crashed engine never recovers, so load a new one next time
    throw error;
  }
  const masks = result.segmentationMasks ?? [];
  try {
    if (result.landmarks.length === 0 || masks.length === 0) {
      throw new PhotoProblem("I couldn't find a person in that photo. Try a full-body photo.");
    }
    const landmarks = result.landmarks[0];
    const points = {} as Record<Joint, Point>;
    let unclear = false;
    for (const [name, index] of Object.entries(JOINTS) as [Joint, number][]) {
      const { x, y, visibility } = landmarks[index]; // x and y are 0..1 of the photo
      points[name] = { x: x * width, y: y * height };
      if (x < 0 || x > 1 || y < 0 || y > 1 || visibility < 0.5) unclear = true;
    }

    // The mask says how likely each pixel is to be the person (0..1).
    // Use it as opacity, with a soft edge between 0.3 and 0.7.
    const mask = masks[0];
    const values = mask.getAsFloat32Array();
    const pixels = context.getImageData(0, 0, width, height);
    for (let y = 0; y < height; y++) {
      const my = Math.floor((y * mask.height) / height);
      for (let x = 0; x < width; x++) {
        const mx = Math.floor((x * mask.width) / width);
        const t = Math.min(1, Math.max(0, (values[my * mask.width + mx] - 0.3) / 0.4));
        pixels.data[(y * width + x) * 4 + 3] = Math.round(t * t * (3 - 2 * t) * 255);
      }
    }
    context.putImageData(pixels, 0, 0);

    const cutout = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b === null ? reject(new Error("No image")) : resolve(b)), "image/png")
    );
    return {
      me: { cutout, width, height, points },
      warning: unclear
        ? "Some of your body is hidden or out of frame. A head-to-feet photo will fit clothes better."
        : null,
    };
  } finally {
    masks.forEach((mask) => mask.close()); // free the model's memory
  }
}
