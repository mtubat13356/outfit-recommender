"use client";

import { useEffect, useState } from "react";
import type { ClothingItem } from "@/data/clothing";
import { getPhoto } from "@/lib/photos";

type Props = {
  item: ClothingItem;
  version: number; // goes up when a photo may have changed
  className: string;
};

// Shows the item's photo, or its color if it has none.
// Use key={item.id} where the item can change, so an old photo never lingers.
export default function ItemPhoto({ item, version, className }: Props) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    let objectUrl: string | null = null;
    getPhoto(item.id)
      .then((photo) => {
        if (ignore) return;
        // An object URL is a temporary address for data held in memory
        objectUrl = photo === undefined ? null : URL.createObjectURL(photo);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!ignore) setUrl(null); // storage blocked: fall back to the color
      });
    return () => {
      ignore = true;
      if (objectUrl !== null) URL.revokeObjectURL(objectUrl); // free the memory
    };
  }, [item.id, version]);

  return url === null ? (
    <div className={className} style={{ backgroundColor: item.color }} />
  ) : (
    // next/image optimizes on the server, but this photo exists only in the browser
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={item.name} className={`${className} bg-white object-contain`} />
  );
}
