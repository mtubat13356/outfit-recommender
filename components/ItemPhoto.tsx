"use client";

import { useEffect, useState } from "react";
import type { ClothingItem } from "@/data/clothing";
import { cutOutClothing } from "@/lib/clothingCutout";
import { getPhoto } from "@/lib/photos";

type Props = {
  item: ClothingItem;
  version: number; // goes up when a photo may have changed
  className: string;
};

// Shows the item cut out from its photo, or the whole photo if that didn't
// work, or its color if it has no photo.
// Use key={item.id} where the item can change, so an old photo never lingers.
export default function ItemPhoto({ item, version, className }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const made: string[] = [];

    function show(image: Blob | null) {
      if (ignore) return;
      // An object URL is a temporary address for data held in memory
      const next = image === null ? null : URL.createObjectURL(image);
      if (next !== null) made.push(next);
      setUrl(next);
    }

    async function load() {
      const photo = await getPhoto(item.id);
      if (photo === undefined) {
        show(null);
        if (!ignore) setProblem(null);
        return;
      }
      const cutout = await cutOutClothing(item.id, photo);
      show(cutout.image ?? photo);
      if (!ignore) setProblem(cutout.image === null ? cutout.reason : null);
    }

    load().catch(() => show(null)); // storage blocked: fall back to the color
    return () => {
      ignore = true;
      made.forEach((u) => URL.revokeObjectURL(u)); // free the memory
    };
  }, [item.id, version]);

  if (url === null) return <div className={className} style={{ backgroundColor: item.color }} />;
  return (
    <div className={`relative ${className} bg-zinc-200`}>
      {/* next/image optimizes on the server, but this photo exists only in the browser */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={item.name} className="h-full w-full object-contain" />
      {problem !== null && (
        <p className="absolute inset-x-0 bottom-0 bg-black/70 px-1 text-center text-[10px] text-white">
          Not cut out: {problem}
        </p>
      )}
    </div>
  );
}
