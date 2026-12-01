"use client";

import { useEffect, useState } from "react";
import { CATEGORIES, type Category, type ClothingItem } from "@/data/clothing";
import type { Picks } from "@/components/OutfitApp";
import TryOn from "@/components/TryOn";
import ItemPhoto from "@/components/ItemPhoto";

// Returns the position of the item to show after an arrow click.
//   index     = the position shown now (0 = first item)
//   direction = -1 for ◀, +1 for ▶
//   length    = how many items are in this row
// Going past the last item should wrap around to the first, and ◀ on the
// first item should wrap around to the last, like a carousel.
// Examples: step(0, +1, 5) → 1   step(4, +1, 5) → 0   step(0, -1, 5) → 4
function step(index: number, direction: number, length: number): number {
  const next = index + direction;
  if (next >= length) return 0;
  if (next < 0) return length - 1;
  return next;
}

// You can go without these, so their rows start at position 0 = "none"
const OPTIONAL: Category[] = ["sweatshirt", "jacket"];

type Props = {
  wardrobeVersion: number;
  meVersion: number;
  picks: Picks;
  onPick: (category: Category, id: string | null) => void;
};

export default function Closet({ wardrobeVersion, meVersion, picks, onPick }: Props) {
  const [items, setItems] = useState<ClothingItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Same loading pattern as Wardrobe: fetch on first render and after changes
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
        if (!ignore) setError("Couldn't load your closet.");
      });
    return () => {
      ignore = true;
    };
  }, [wardrobeVersion]);

  // Each row's choices, and which one is showing
  const rows = CATEGORIES.map((info) => {
    const own = items.filter((item) => item.category === info.category);
    const choices: (ClothingItem | null)[] =
      OPTIONAL.includes(info.category) && own.length > 0 ? [null, ...own] : own;
    // Not chosen yet, or since deleted: show the first choice
    const pick = picks[info.category];
    const found = pick === undefined ? 0 : choices.findIndex((c) => (c?.id ?? null) === pick);
    const index = Math.max(0, found);
    return { ...info, choices, index, item: choices[index] };
  });
  const worn = rows.flatMap(({ item }) => (item ? [item] : []));

  function flip(category: Category, choices: (ClothingItem | null)[], index: number, direction: number) {
    onPick(category, choices[step(index, direction, choices.length)]?.id ?? null);
  }

  return (
    <section id="my-closet" className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold">My closet</h2>
      {error !== null && <p className="mt-2 text-sm text-red-600">{error}</p>}

      <TryOn worn={worn} wardrobeVersion={wardrobeVersion} meVersion={meVersion} />

      <div className="mt-4 space-y-3">
        {rows.map(({ category, emoji, label, choices, index, item }) => {
          return (
            <div key={category} className="flex items-center gap-3">
              <button
                onClick={() => flip(category, choices, index, -1)}
                disabled={choices.length < 2}
                aria-label={`Previous ${label.toLowerCase()}`}
                className="rounded-full px-3 py-2 text-lg hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
              >
                ◀
              </button>

              <div className="flex flex-1 items-center gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
                {item === null ? (
                  <span className="text-sm text-zinc-500">
                    {emoji} No {label.toLowerCase()} · 1 / {choices.length}
                  </span>
                ) : item === undefined ? (
                  <span className="text-sm text-zinc-500">
                    {emoji} No {label.toLowerCase()} in your closet
                  </span>
                ) : (
                  <>
                    <ItemPhoto
                      key={item.id}
                      item={item}
                      version={wardrobeVersion}
                      className="h-24 w-24 shrink-0 rounded-md border border-zinc-300 dark:border-zinc-600"
                    />
                    <span className="flex-1">
                      <span className="block font-medium">{item.name}</span>
                      <span className="text-xs text-zinc-500">
                        {emoji} {label} · {index + 1} / {choices.length}
                      </span>
                    </span>
                  </>
                )}
              </div>

              <button
                onClick={() => flip(category, choices, index, +1)}
                disabled={choices.length < 2}
                aria-label={`Next ${label.toLowerCase()}`}
                className="rounded-full px-3 py-2 text-lg hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800"
              >
                ▶
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
