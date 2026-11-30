"use client";

import { useState } from "react";
import { CATEGORIES } from "@/data/clothing";
import { GARMENTS } from "@/data/garments";
import { savePhoto, shrinkPhoto, UNREADABLE_PHOTO } from "@/lib/photos";

const OCCASIONS = ["casual", "school", "work", "formal", "sport"];

// Written by the user: returns a NEW array with `occasion` added or removed
function toggleOccasion(occasions: string[], occasion: string): string[] {
  if (occasions.includes(occasion)) {
    return occasions.filter((o) => o !== occasion); // remove it
  }
  return [...occasions, occasion]; // add it
}

const inputClass =
  "mt-1 block w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700";

export default function AddItemForm({ onAdded }: { onAdded: () => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState("Short-sleeve top");
  const [color, setColor] = useState("");
  const [occasions, setOccasions] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  // Changing a key makes React rebuild the file box, which is how we empty it
  const [fileKey, setFileKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const garment = GARMENTS.find((g) => g.kind === kind);
    if (garment === undefined) return;
    setSaving(true);
    setError(null);
    try {
      // Read the photo first: if it's unusable, stop before creating the item
      let photo: Blob | null = null;
      if (file !== null) {
        try {
          photo = await shrinkPhoto(file);
        } catch {
          setError(UNREADABLE_PHOTO);
          return;
        }
      }

      const res = await fetch("/api/clothing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          category: garment.category,
          color,
          occasions,
          minTemp: garment.minTemp,
          maxTemp: garment.maxTemp,
        }),
      });
      if (!res.ok) {
        // Show the server's message, e.g. from validateClothingInput
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Couldn't add the item.");
        return;
      }
      // The server made the id; the photo is stored under it
      const item: { id: string } = await res.json();
      if (photo !== null) {
        try {
          await savePhoto(item.id, photo);
        } catch {
          setError("The item was added, but its photo couldn't be saved in this browser.");
        }
      }

      // 201 Created: clear the form and tell the parent the wardrobe changed
      setName("");
      setColor("");
      setOccasions([]);
      setFile(null);
      setFileKey((k) => k + 1);
      onAdded();
    } catch {
      setError("Couldn't reach the server.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 border-t border-zinc-200 pt-6 dark:border-zinc-800">
      <h3 className="font-semibold">Add an item</h3>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="col-span-2 block text-sm">
          Photo
          <input
            key={fileKey}
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className={inputClass}
          />
        </label>
        <label className="col-span-2 block text-sm">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Green Jacket" className={inputClass} />
        </label>
        <label className="block text-sm">
          Type
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={inputClass}>
            {CATEGORIES.map(({ category, plural }) => (
              <optgroup key={category} label={plural}>
                {GARMENTS.filter((g) => g.category === category).map((g) => (
                  <option key={g.kind} value={g.kind}>
                    {g.kind}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Color
          <input value={color} onChange={(e) => setColor(e.target.value)} placeholder="e.g. green" className={inputClass} />
        </label>
      </div>

      <fieldset className="mt-3">
        <legend className="text-sm">Occasions</legend>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {OCCASIONS.map((o) => (
            <label key={o} className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={occasions.includes(o)}
                onChange={() => setOccasions(toggleOccasion(occasions, o))}
              />
              {o}
            </label>
          ))}
        </div>
      </fieldset>

      {error !== null && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={saving}
        className="mt-4 w-full rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {saving ? "Adding…" : "Add item"}
      </button>
    </form>
  );
}
