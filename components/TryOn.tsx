"use client";

import { useEffect, useRef, useState } from "react";
import type { Category, ClothingItem } from "@/data/clothing";
import { NO_ADJUST, place, shoulderWidth, type Adjust } from "@/lib/fit";
import { getMe, type Me } from "@/lib/me";
import { getAdjust, getWearable, saveAdjust, type Wearable } from "@/lib/wearable";

// Drawn in this order, so later ones cover earlier ones
const LAYERS: Category[] = ["shoes", "bottom", "top", "sweatshirt", "jacket"];

type Dressed = Wearable & { url: string };
type Props = { worn: ClothingItem[]; wardrobeVersion: number; meVersion: number };

export default function TryOn({ worn, wardrobeVersion, meVersion }: Props) {
  const [me, setMe] = useState<{ data: Me; url: string } | null>(null);
  const [clothes, setClothes] = useState<Record<string, Dressed | null>>({}); // null = can't be worn
  const [adjusts, setAdjusts] = useState<Record<string, Adjust>>({});
  const [selected, setSelected] = useState<Category>("top");
  const [status, setStatus] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; from: Adjust; now: Adjust } | null>(null);

  useEffect(() => {
    let ignore = false;
    let url: string | null = null;
    getMe()
      .then((data) => {
        if (ignore) return;
        if (data !== undefined) url = URL.createObjectURL(data.cutout);
        setMe(data !== undefined && url !== null ? { data, url } : null);
      })
      .catch(() => {});
    return () => {
      ignore = true;
      if (url !== null) URL.revokeObjectURL(url);
    };
  }, [meVersion]);

  // Reload the clothes whenever the outfit (or the wardrobe) changes
  const wornIds = worn.map((item) => item.id).join(",");
  useEffect(() => {
    let ignore = false;
    const urls: string[] = [];
    async function load() {
      for (const id of wornIds.split(",").filter(Boolean)) {
        const [wearable, adjust] = await Promise.all([
          getWearable(id).catch(() => null),
          getAdjust(id).catch(() => NO_ADJUST),
        ]);
        if (ignore) return;
        let dressed: Dressed | null = null;
        if (wearable !== null) {
          const url = URL.createObjectURL(wearable.image);
          urls.push(url);
          dressed = { ...wearable, url };
        }
        setAdjusts((prev) => ({ ...prev, [id]: adjust }));
        setClothes((prev) => ({ ...prev, [id]: dressed }));
      }
    }
    load();
    return () => {
      ignore = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
      setClothes({}); // their URLs no longer work
    };
  }, [wornIds, wardrobeVersion]);

  if (me === null) {
    return (
      <p className="mt-4 rounded-lg border border-dashed border-zinc-400 p-4 text-sm text-zinc-500">
        Add your photo above to see these clothes on you.
      </p>
    );
  }

  const { data, url } = me;
  const current = worn.find((item) => item.category === selected) ?? worn[0];
  const adjust = current === undefined ? NO_ADJUST : (adjusts[current.id] ?? NO_ADJUST);
  // Everything above this line (roughly the chin) is the head
  const { leftShoulder, rightShoulder } = data.points;
  const chin = Math.max(0, (leftShoulder.y + rightShoulder.y) / 2 - shoulderWidth(data.points) * 0.3);
  const missing = worn.filter((item) => clothes[item.id] === null);

  function keep(id: string, next: Adjust) {
    setAdjusts((prev) => ({ ...prev, [id]: next }));
    saveAdjust(id, next).then(
      () => setStatus(null),
      () => setStatus("Couldn't save that adjustment in this browser.")
    );
  }

  // Screen position → photo pixels, whatever size the picture is shown at
  function toPhoto(event: React.PointerEvent) {
    const matrix = svg.current?.getScreenCTM();
    if (!matrix) return null;
    return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  }

  function onPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    const p = toPhoto(event);
    if (p === null || current === undefined) return;
    // Keep receiving moves even if the pointer leaves the picture
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: current.id, x: p.x, y: p.y, from: adjust, now: adjust };
  }

  function onPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const d = drag.current;
    const p = toPhoto(event);
    if (d === null || p === null) return;
    const unit = shoulderWidth(data.points);
    d.now = { ...d.from, dx: d.from.dx + (p.x - d.x) / unit, dy: d.from.dy + (p.y - d.y) / unit };
    setAdjusts((prev) => ({ ...prev, [d.id]: d.now }));
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (d !== null && d.now !== d.from) keep(d.id, d.now); // save once, at the end
  }

  return (
    <div className="mt-4">
      <svg
        ref={svg}
        viewBox={`0 0 ${data.width} ${data.height}`}
        role="img"
        aria-label="You wearing this outfit"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="max-h-[36rem] w-full cursor-move touch-none select-none rounded-lg bg-zinc-200"
      >
        <image href={url} width={data.width} height={data.height} />
        {LAYERS.flatMap((category) => worn.filter((item) => item.category === category)).map((item) => {
          const piece = clothes[item.id];
          if (!piece) return null;
          const spots = place(item.category, piece.shape, data.points, adjusts[item.id] ?? NO_ADJUST);
          return spots.map((p, i) => (
            <image
              key={`${item.id}-${i}`}
              data-item={item.id}
              href={piece.url}
              width={p.width}
              height={p.height}
              preserveAspectRatio="none"
              transform={`translate(${p.mirror ? p.x + p.width : p.x} ${p.y}) scale(${p.mirror ? -1 : 1} 1)`}
            />
          ));
        })}
        {/* The head again, on top, so a hood sits behind it instead of over the face */}
        <clipPath id="head">
          <rect width={data.width} height={chin} />
        </clipPath>
        <image href={url} width={data.width} height={data.height} clipPath="url(#head)" />
      </svg>

      {missing.length > 0 && (
        <p className="mt-2 text-xs text-zinc-500">
          Not shown (needs a photo that can be cut out): {missing.map((item) => item.name).join(", ")}
        </p>
      )}
      {status !== null && <p role="status" className="mt-2 text-xs text-red-600">{status}</p>}

      {current !== undefined && (
        <div className="mt-3 text-sm">
          <p className="text-xs text-zinc-500">Pick a piece, then drag on the picture to move it.</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {worn.map((item) => (
              <button
                key={item.id}
                onClick={() => setSelected(item.category)}
                aria-pressed={item.id === current.id}
                className="rounded-full border border-zinc-400 px-2 py-0.5 text-xs aria-pressed:bg-zinc-900 aria-pressed:text-white dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900"
              >
                {item.category}
              </button>
            ))}
          </div>
          <label className="mt-2 flex items-center gap-2 text-xs">
            Size
            <input
              type="range"
              min={0.4}
              max={2}
              step={0.02}
              value={adjust.scale}
              aria-label="Size"
              onChange={(e) => keep(current.id, { ...adjust, scale: Number(e.target.value) })}
              className="flex-1"
            />
            <button onClick={() => keep(current.id, NO_ADJUST)} className="underline">
              Reset
            </button>
          </label>
        </div>
      )}
    </div>
  );
}
