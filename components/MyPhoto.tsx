"use client";

import { useEffect, useState } from "react";
import { cutOut, PhotoProblem } from "@/lib/cutout";
import { deleteMe, getMe, saveMe, type Me } from "@/lib/me";

export default function MyPhoto({ onChange }: { onChange: () => void }) {
  const [me, setMe] = useState<Me | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [showPoints, setShowPoints] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    getMe()
      .then((saved) => {
        if (ignore || saved === undefined) return;
        setMe(saved);
        setUrl(URL.createObjectURL(saved.cutout));
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, []);

  // Free the previous picture's memory when it's replaced
  useEffect(() => {
    return () => {
      if (url !== null) URL.revokeObjectURL(url);
    };
  }, [url]);

  async function handleFile(file: File) {
    setBusy(true);
    setStatus("Finding you in the photo… (the first time takes longer)");
    try {
      const result = await cutOut(file);
      try {
        await saveMe(result.me);
        setStatus(result.warning);
        onChange(); // the closet dresses this photo
      } catch {
        setStatus("This works for now, but your photo couldn't be saved in this browser.");
      }
      setMe(result.me);
      setUrl(URL.createObjectURL(result.me.cutout));
    } catch (error) {
      if (!(error instanceof PhotoProblem)) console.error(error); // keep the cause findable
      setStatus(
        error instanceof PhotoProblem
          ? error.message
          : "Couldn't load the photo tool. Check your internet and try again."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!confirm("Delete your photo from this browser?")) return;
    try {
      await deleteMe();
      setMe(null);
      setUrl(null);
      setStatus(null);
      onChange();
    } catch {
      setStatus("Couldn't delete your photo. Try again.");
    }
  }

  return (
    <section className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <h2 className="text-lg font-semibold">My photo</h2>
      <label className="mt-1 block text-xs text-zinc-500">
        Full body, facing the camera, plain background. It stays in this browser.
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          aria-label="My photo"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file !== undefined) handleFile(file);
          }}
          className="mt-2 block w-full text-sm"
        />
      </label>

      {status !== null && <p role="alert" className="mt-2 text-sm text-zinc-500">{status}</p>}

      {me !== null && url !== null && (
        <>
          {/* An SVG with the photo's own pixel size as its coordinates, so a point
              at (x, y) in the photo lands on the same spot at any screen size */}
          <svg
            viewBox={`0 0 ${me.width} ${me.height}`}
            role="img"
            aria-label="Your cutout"
            className="mt-4 max-h-[32rem] w-full rounded-lg bg-zinc-200"
          >
            <image href={url} width={me.width} height={me.height} />
            {showPoints &&
              Object.entries(me.points).map(([name, { x, y }]) => (
                <circle key={name} cx={x} cy={y} r={me.height / 90} fill="#e11d48" stroke="white" strokeWidth={2}>
                  <title>{name}</title>
                </circle>
              ))}
          </svg>
          <div className="mt-3 flex items-center justify-between text-sm">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={showPoints} onChange={(e) => setShowPoints(e.target.checked)} />
              Show body points
            </label>
            <button onClick={handleDelete} disabled={busy} className="text-red-600 underline">
              Delete my photo
            </button>
          </div>
        </>
      )}
    </section>
  );
}
