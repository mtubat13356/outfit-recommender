import { CATEGORIES, type ClothingItem } from "@/data/clothing";
import { run } from "@/lib/photos";
import { validateClothingInput } from "@/lib/validateClothing";

// Each visitor's closet, in their own browser. Items share a store with their
// photos, so an item and its photo are saved or deleted together or not at all.

const itemKey = (id: string) => `item:${id}`;
const ALL_ITEMS = () => IDBKeyRange.bound("item:", "item:\uffff");
const READY = "closet-ready";

// Earlier versions kept the closet in a local Postgres database. The first
// time, copy it over WITH ITS IDS, because photos are stored under those ids.
async function moveFromDatabase(): Promise<void> {
  if ((await run("readonly", (s) => s.get(READY))) !== undefined) return;

  const res = await fetch("/api/clothing");
  let items: ClothingItem[] = [];
  if (res.ok) items = await res.json();
  // 404 means a deployed site, which has no database: start with an empty closet.
  // Anything else is a failure, and must not be mistaken for an empty closet.
  else if (res.status !== 404) throw new Error("Couldn't read the old closet");

  await run("readwrite", (store) => {
    for (const item of items) store.put(item, itemKey(item.id));
    return store.put(true, READY); // same transaction: all of it or none of it
  });
}

let ready: Promise<void> | null = null;

function ensureReady(): Promise<void> {
  ready ??= moveFromDatabase().catch((error) => {
    ready = null; // so trying again really tries again
    throw error;
  });
  return ready;
}

export async function listItems(): Promise<ClothingItem[]> {
  await ensureReady();
  const items: ClothingItem[] = await run("readonly", (s) => s.getAll(ALL_ITEMS()));
  const order = CATEGORIES.map((c) => c.category);
  return items.sort(
    (a, b) =>
      order.indexOf(a.category) - order.indexOf(b.category) ||
      a.name.localeCompare(b.name) ||
      a.id.localeCompare(b.id)
  );
}

// An error whose message is meant for the user
export class InvalidItem extends Error {}

export async function addItem(input: unknown, photo: Blob | null): Promise<void> {
  const result = validateClothingInput(input);
  if (!result.ok) throw new InvalidItem(result.error);
  await ensureReady();
  const item: ClothingItem = { id: crypto.randomUUID(), ...result.data };
  await run("readwrite", (store) => {
    if (photo !== null) store.put(photo, item.id);
    return store.put(item, itemKey(item.id));
  });
  // Ask the browser not to clear this when it runs low on space
  navigator.storage?.persist?.().catch(() => {});
}

export async function deleteItem(id: string): Promise<void> {
  await run("readwrite", (store) => {
    store.delete(id); // photo
    store.delete(`cutout:${id}`);
    store.delete(`fit:${id}`);
    return store.delete(itemKey(id));
  });
}
