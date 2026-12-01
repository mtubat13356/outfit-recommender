import { cutOutClothing } from "@/lib/clothingCutout";
import { measure, NO_ADJUST, type Adjust, type Shape } from "@/lib/fit";
import { getPhoto, run } from "@/lib/photos";

export type Wearable = { image: Blob; shape: Shape };

// The item's cutout plus its measurements, or null if it can't be worn yet
export async function getWearable(id: string): Promise<Wearable | null> {
  const photo = await getPhoto(id);
  if (photo === undefined) return null;
  const { image } = await cutOutClothing(id, photo);
  if (image === null) return null;

  const bitmap = await createImageBitmap(image);
  const { width, height } = bitmap;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) throw new Error("Canvas unavailable");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { data } = context.getImageData(0, 0, width, height);
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  return { image, shape: measure(alpha, width, height) };
}

const adjustKey = (id: string) => `fit:${id}`;

export async function getAdjust(id: string): Promise<Adjust> {
  return (await run<Adjust | undefined>("readonly", (s) => s.get(adjustKey(id)))) ?? NO_ADJUST;
}

export async function saveAdjust(id: string, adjust: Adjust): Promise<void> {
  await run("readwrite", (s) => s.put(adjust, adjustKey(id)));
}
