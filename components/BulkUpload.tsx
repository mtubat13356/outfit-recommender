"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/data/clothing";
import { GARMENTS } from "@/data/garments";
import { classify, loadClassifier } from "@/lib/classify";
import { savePhoto, shrinkPhoto } from "@/lib/photos";

type Draft = {
  key: string;
  photo: Blob;
  url: string; // object URL, for showing the photo
  kind: string;
  color: string;
  sure: boolean;
  include: boolean;
};

function makeName(color: string, kind: string): string {
  return color.charAt(0).toUpperCase() + color.slice(1) + " " + kind.toLowerCase();
}

// Pick many photos at once; the AI fills in everything, and one click adds them all.
export default function BulkUpload({ onAdded }: { onAdded: () => void }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Free the photos' memory if this component goes away
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const all = urls.current;
    return () => all.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function discard(draft: Draft) {
    URL.revokeObjectURL(draft.url);
    urls.current.delete(draft.url);
    setDrafts((prev) => prev.filter((d) => d.key !== draft.key));
  }

  function change(key: string, fields: Partial<Draft>) {
    setDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, ...fields } : d)));
  }

  async function handleFiles(files: File[]) {
    setBusy(true);
    const unreadable: string[] = [];
    let skipped = 0;
    try {
      setStatus("Getting the AI ready…");
      await loadClassifier((percent) =>
        setStatus(`Downloading the AI, first time only: ${percent}%`)
      );
      for (const [i, file] of files.entries()) {
        setStatus(`Looking at photo ${i + 1} of ${files.length}…`);
        await new Promise((resolve) => setTimeout(resolve)); // let the page redraw
        try {
          // Classify the original, so a tiny image is judged at its real size
          const guess = await classify(file);
          const photo = await shrinkPhoto(file);
          const url = URL.createObjectURL(photo);
          urls.current.add(url);
          if (!guess.looksLikeClothes) skipped++;
          const draft: Draft = {
            key: crypto.randomUUID(),
            photo,
            url,
            kind: guess.kind,
            color: guess.color,
            sure: guess.sure,
            include: guess.looksLikeClothes,
          };
          setDrafts((prev) => [...prev, draft]);
        } catch {
          unreadable.push(file.name);
        }
      }
      const notes = [];
      if (skipped > 0) notes.push(`${skipped} didn't look like clothes, so I unticked them.`);
      if (unreadable.length > 0) notes.push(`Couldn't read: ${unreadable.join(", ")}. Try JPEG or PNG.`);
      setStatus(notes.length > 0 ? notes.join(" ") : null);
    } catch {
      setStatus("Couldn't load the AI. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function addAll() {
    setBusy(true);
    let added = 0;
    let failed = 0;
    for (const draft of drafts.filter((d) => d.include)) {
      const garment = GARMENTS.find((g) => g.kind === draft.kind);
      if (garment === undefined) continue;
      setStatus(`Adding ${added + failed + 1}…`);
      try {
        const color = draft.color.trim() || "grey";
        const res = await fetch("/api/clothing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: makeName(color, draft.kind),
            category: garment.category,
            color,
            occasions: garment.occasions,
            minTemp: garment.minTemp,
            maxTemp: garment.maxTemp,
          }),
        });
        if (!res.ok) throw new Error();
        const item: { id: string } = await res.json();
        try {
          await savePhoto(item.id, draft.photo);
        } catch (error) {
          // Don't leave an item without its photo; undo, so it can be retried
          await fetch(`/api/clothing/${item.id}`, { method: "DELETE" });
          throw error;
        }
        discard(draft);
        added++;
      } catch {
        failed++; // stays in the list
      }
    }
    setStatus(
      `Added ${added} item${added === 1 ? "" : "s"}.` +
        (failed > 0 ? ` ${failed} couldn't be saved and are still below.` : "")
    );
    setBusy(false);
    onAdded();
  }

  const chosen = drafts.filter((d) => d.include).length;

  return (
    <div className="mt-4 rounded-lg border border-dashed border-zinc-400 p-4">
      <label className="block text-sm font-medium">
        Upload your whole closet
        <span className="block text-xs font-normal text-zinc-500">
          Select all your photos at once, one item per photo. The AI sorts them for you.
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          disabled={busy}
          aria-label="Closet photos"
          onChange={(event) => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            if (files.length > 0) handleFiles(files);
          }}
          className="mt-2 block w-full text-sm"
        />
      </label>

      {status !== null && <p role="status" className="mt-2 text-sm text-zinc-500">{status}</p>}

      {drafts.length > 0 && (
        <>
          <ul className="mt-3 space-y-2">
            {drafts.map((d) => (
              <li key={d.key} className={`flex items-center gap-2 ${d.include ? "" : "opacity-50"}`}>
                <input
                  type="checkbox"
                  aria-label="Include this photo"
                  checked={d.include}
                  disabled={busy}
                  onChange={(e) => change(d.key, { include: e.target.checked })}
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={d.url} alt="" className="h-16 w-16 shrink-0 rounded bg-white object-contain" />
                <div className="min-w-0 flex-1">
                  <select
                    aria-label="Type"
                    value={d.kind}
                    disabled={busy}
                    onChange={(e) => change(d.key, { kind: e.target.value, sure: true })}
                    className="w-full rounded border border-zinc-300 bg-transparent px-1 py-0.5 text-sm dark:border-zinc-700"
                  >
                    {CATEGORIES.map(({ category, plural }) => (
                      <optgroup key={category} label={plural}>
                        {GARMENTS.filter((g) => g.category === category).map((g) => (
                          <option key={g.kind}>{g.kind}</option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <input
                    aria-label="Color"
                    value={d.color}
                    disabled={busy}
                    onChange={(e) => change(d.key, { color: e.target.value })}
                    className="mt-1 w-full rounded border border-zinc-300 bg-transparent px-1 py-0.5 text-sm dark:border-zinc-700"
                  />
                  {!d.sure && d.include && <p className="text-xs text-amber-600">Not sure, worth a look</p>}
                </div>
                <button onClick={() => discard(d)} disabled={busy} aria-label="Discard this photo" className="px-2 text-zinc-400 hover:text-red-600">
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <button
            onClick={addAll}
            disabled={busy || chosen === 0}
            className="mt-3 w-full rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900"
          >
            Add all {chosen}
          </button>
        </>
      )}
    </div>
  );
}
