import type { InferenceSession } from "onnxruntime-web";
import embeddings from "@/data/garmentEmbeddings.json";
import { GARMENTS } from "@/data/garments";
import { mainColor } from "@/lib/colorName";

// FashionSigLIP (Apache-2.0), run inside the browser. The model is downloaded
// once (94 MB); photos are never sent anywhere. The link names an exact version.
const MODEL_URL =
  "https://huggingface.co/Marqo/marqo-fashionSigLIP/resolve/c56244cc94f92419e8369fa71efdaf403b124ce8/onnx/vision_model_quantized.onnx";
const SIZE = 224; // the model only accepts 224x224 images

// Below this, the photo barely resembles any clothing (measured on test photos)
const MIN_SCORE = 0.02;
// If the top two types score this close, the guess could easily be wrong
const CLOSE_CALL = 0.015;

type Ort = typeof import("onnxruntime-web");
let loading: Promise<{ ort: Ort; session: InferenceSession }> | null = null;

async function downloadModel(onProgress: (percent: number) => void): Promise<Uint8Array> {
  // The Cache API keeps the model so later visits skip the download
  const cache = await caches.open("clothing-ai-v1").catch(() => null);
  const saved = await cache?.match(MODEL_URL);
  if (saved !== undefined) return new Uint8Array(await saved.arrayBuffer());

  const res = await fetch(MODEL_URL);
  if (!res.ok || res.body === null) throw new Error(`Model download failed (${res.status})`);
  const total = Number(res.headers.get("content-length")) || 94_000_000;
  const chunks: BlobPart[] = [];
  let received = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(Math.min(100, Math.round((received / total) * 100)));
  }
  const blob = new Blob(chunks);
  await cache?.put(MODEL_URL, new Response(blob)).catch(() => {}); // fine if it's full
  return new Uint8Array(await blob.arrayBuffer());
}

export function loadClassifier(onProgress: (percent: number) => void) {
  loading ??= (async () => {
    // Loaded from public/ort instead of being bundled: it's large and optional
    const url = "/ort/ort.wasm.min.mjs";
    const ort: Ort = await import(/* turbopackIgnore: true */ url);
    ort.env.wasm.wasmPaths = "/ort/";
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(await downloadModel(onProgress), {
      executionProviders: ["wasm"],
    });
    return { ort, session };
  })().catch((error) => {
    loading = null; // so trying again really tries again
    throw error;
  });
  return loading;
}

export type Guess = { kind: string; color: string; sure: boolean; looksLikeClothes: boolean };

export async function classify(photo: Blob): Promise<Guess> {
  const { ort, session } = await loadClassifier(() => {});

  const image = await createImageBitmap(photo);
  const tiny = Math.min(image.width, image.height) < 100; // e.g. an accidental screenshot
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("Canvas unavailable");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, SIZE, SIZE);
  image.close();
  const { data } = context.getImageData(0, 0, SIZE, SIZE);

  // The model wants all reds, then all greens, then all blues, scaled to -1..1
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    for (let c = 0; c < 3; c++) input[c * SIZE * SIZE + i] = data[i * 4 + c] / 127.5 - 1;
  }
  const output = await session.run({
    pixel_values: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]),
  });
  const vector = output.image_embeds.data as Float32Array;
  const length = Math.hypot(...vector);

  // Compare the photo with each type's phrase; a higher score is more alike
  const labels: Record<string, number[]> = embeddings;
  const ranked = GARMENTS.map(({ kind }) => ({
    kind,
    score: labels[kind].reduce((sum, x, i) => sum + (x * vector[i]) / length, 0),
  })).sort((a, b) => b.score - a.score);

  // Color: the middle of the photo, where the clothing almost always is
  const box = Math.round(SIZE * 0.4);
  const start = Math.round(SIZE * 0.3);
  const color = mainColor(context.getImageData(start, start, box, box).data);

  return {
    kind: ranked[0].kind,
    color,
    sure: ranked[0].score - ranked[1].score >= CLOSE_CALL,
    looksLikeClothes: !tiny && ranked[0].score >= MIN_SCORE,
  };
}
