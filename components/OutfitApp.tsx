"use client";

import { useState } from "react";
import type { Category } from "@/data/clothing";
import type { Outfit } from "@/lib/recommendOutfit";
import Closet from "@/components/Closet";
import MyPhoto from "@/components/MyPhoto";
import OutfitControls from "@/components/OutfitControls";
import Wardrobe from "@/components/Wardrobe";

export type Picks = Partial<Record<Category, string | null>>;

// The parent of both sections. It owns wardrobeVersion ("lifting state up"),
// so a change in the wardrobe list can tell the outfit picker to refresh.
export default function OutfitApp() {
  const [wardrobeVersion, setWardrobeVersion] = useState(0);
  const [meVersion, setMeVersion] = useState(0); // goes up when your photo changes
  // Which item each closet row shows, by id. null = "none", missing = not chosen yet.
  const [picks, setPicks] = useState<Picks>({});
  const bump = () => setWardrobeVersion((v) => v + 1);

  function dress(outfit: Outfit) {
    setPicks({
      top: outfit.top.id,
      sweatshirt: outfit.sweatshirt?.id ?? null,
      jacket: outfit.jacket?.id ?? null,
      bottom: outfit.bottom.id,
      shoes: outfit.shoe.id,
    });
    document.getElementById("my-closet")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <>
      <MyPhoto onChange={() => setMeVersion((v) => v + 1)} />
      <Closet wardrobeVersion={wardrobeVersion} meVersion={meVersion} picks={picks} onPick={(category, id) => setPicks((prev) => ({ ...prev, [category]: id }))} />
      <OutfitControls wardrobeVersion={wardrobeVersion} onDress={dress} />
      <Wardrobe wardrobeVersion={wardrobeVersion} onChange={bump} />
    </>
  );
}
