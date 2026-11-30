"use client";

import { useEffect, useState } from "react";
import { CATEGORIES, type ClothingItem } from "@/data/clothing";
import AddItemForm from "@/components/AddItemForm";
import BulkUpload from "@/components/BulkUpload";
import ItemPhoto from "@/components/ItemPhoto";
import { deletePhoto, savePhoto, shrinkPhoto, UNREADABLE_PHOTO } from "@/lib/photos";

type Props = {
  wardrobeVersion: number; // goes up whenever the wardrobe changes
  onChange: () => void; // call this after we change the wardrobe
};

export default function Wardrobe({ wardrobeVersion, onChange }: Props) {
  const [items, setItems] = useState<ClothingItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Load the list on first render, and again whenever wardrobeVersion changes
  useEffect(() => {
    let ignore = false;
    fetch("/api/clothing")
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data: ClothingItem[]) => {
        if (!ignore) {
          setItems(data);
          setError(null);
        }
      })
      .catch(() => {
        if (!ignore) setError("Couldn't load your wardrobe.");
      });
    return () => {
      ignore = true;
    };
  }, [wardrobeVersion]);

  async function removeItem(item: ClothingItem) {
    if (!confirm(`Remove "${item.name}" from your wardrobe?`)) return;
    const res = await fetch(`/api/clothing/${encodeURIComponent(item.id)}`, { method: "DELETE" });
    if (!res.ok) {
      setError(`Couldn't remove ${item.name}.`);
      return;
    }
    // Delete the photo too, or it would stay in the browser with no item (an orphan)
    await deletePhoto(item.id).catch(() => {});
    onChange(); // tell the parent: the wardrobe changed
  }

  async function changePhoto(item: ClothingItem, file: File) {
    setError(null);
    let photo: Blob;
    try {
      photo = await shrinkPhoto(file);
    } catch {
      setError(UNREADABLE_PHOTO);
      return;
    }
    try {
      await savePhoto(item.id, photo);
      onChange(); // the closet shows this photo too
    } catch {
      setError("Couldn't save the photo in this browser.");
    }
  }

  return (
    <section className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold">My wardrobe ({items.length})</h2>
      {error !== null && <p className="mt-2 text-sm text-red-600">{error}</p>}

      <BulkUpload onAdded={onChange} />

      {CATEGORIES.map(({ category, emoji, plural }) => (
        <div key={category} className="mt-4">
          <h3 className="text-sm font-medium text-zinc-500">{emoji} {plural}</h3>
          <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items
              .filter((item) => item.category === category)
              .map((item) => (
                <li
                  key={item.id}
                  className="relative overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-700"
                >
                  <ItemPhoto item={item} version={wardrobeVersion} className="aspect-square w-full" />
                  <button
                    onClick={() => removeItem(item)}
                    aria-label={`Remove ${item.name}`}
                    className="absolute right-1 top-1 rounded-full bg-white/90 px-2 py-0.5 text-sm text-zinc-600 hover:text-red-600"
                  >
                    ✕
                  </button>
                  <div className="p-2">
                    <p className="text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-zinc-500">
                      {item.minTemp}–{item.maxTemp}°F · {item.occasions.join(", ")}
                    </p>
                    <label className="mt-1 inline-block cursor-pointer text-xs underline focus-within:outline">
                      Add or change photo
                      <input
                        type="file"
                        accept="image/*"
                        aria-label={`Photo of ${item.name}`}
                        className="sr-only"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = ""; // so the same file can be picked again
                          if (file !== undefined) changePhoto(item, file);
                        }}
                      />
                    </label>
                  </div>
                </li>
              ))}
          </ul>
        </div>
      ))}

      <AddItemForm onAdded={onChange} />
    </section>
  );
}
