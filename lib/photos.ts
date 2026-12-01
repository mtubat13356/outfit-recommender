// Clothing photos live in IndexedDB, a small database inside this browser.
// They are never uploaded. Each photo is stored under its clothing item's id.

const STORE = "photos";
const MAX_SIDE = 900; // pixels

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("outfit-recommender", 1);
    // Runs only the first time, to create the store
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// IndexedDB uses callbacks; this wraps one operation in a Promise so we can await it.
export async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result); // only now is it really saved
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error); // e.g. the browser is out of space
    });
  } finally {
    db.close();
  }
}

export function getPhoto(id: string): Promise<Blob | undefined> {
  return run<Blob | undefined>("readonly", (store) => store.get(id));
}

// A cutout is made from the photo and remembered under its own key.
// Changing or deleting the photo must also forget the old cutout.
export type Cutout = { image: Blob } | { image: null; reason: string };

const cutoutKey = (id: string) => `cutout:${id}`;

export async function savePhoto(id: string, photo: Blob): Promise<void> {
  await run("readwrite", (store) => {
    store.delete(cutoutKey(id));
    return store.put(photo, id);
  });
}

export async function deletePhoto(id: string): Promise<void> {
  await run("readwrite", (store) => {
    store.delete(cutoutKey(id));
    store.delete(`fit:${id}`); // where it was dragged to on your photo
    return store.delete(id);
  });
}

export function getCutout(id: string): Promise<Cutout | undefined> {
  return run<Cutout | undefined>("readonly", (store) => store.get(cutoutKey(id)));
}

export async function saveCutout(id: string, cutout: Cutout): Promise<void> {
  await run("readwrite", (store) => store.put(cutout, cutoutKey(id)));
}

// Phone photos are several MB. Redraw smaller on a canvas and save as JPEG.
// Throws if the browser can't read the file as an image.
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("Canvas unavailable");
  context.fillStyle = "white"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob === null ? reject(new Error("Couldn't convert photo")) : resolve(blob)),
      "image/jpeg",
      0.85
    )
  );
}

export const UNREADABLE_PHOTO = "Couldn't read that photo. Try a JPEG or PNG.";
