"use client";

import { useState } from "react";
import Closet from "@/components/Closet";
import MyPhoto from "@/components/MyPhoto";
import OutfitControls from "@/components/OutfitControls";
import Wardrobe from "@/components/Wardrobe";

// The parent of both sections. It owns wardrobeVersion ("lifting state up"),
// so a change in the wardrobe list can tell the outfit picker to refresh.
export default function OutfitApp() {
  const [wardrobeVersion, setWardrobeVersion] = useState(0);
  const [meVersion, setMeVersion] = useState(0); // goes up when your photo changes
  const bump = () => setWardrobeVersion((v) => v + 1);

  return (
    <>
      <MyPhoto onChange={() => setMeVersion((v) => v + 1)} />
      <Closet wardrobeVersion={wardrobeVersion} meVersion={meVersion} />
      <OutfitControls wardrobeVersion={wardrobeVersion} />
      <Wardrobe wardrobeVersion={wardrobeVersion} onChange={bump} />
    </>
  );
}
