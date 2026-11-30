import { run } from "@/lib/photos";

// Your photo. Like clothing photos, it lives only in this browser's IndexedDB.

export type Point = { x: number; y: number }; // pixels in the cutout

// Left and right are the person's own, so "left" is on the right of the photo
export const JOINTS = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const; // numbers are MediaPipe's landmark positions

export type Joint = keyof typeof JOINTS;

export type Me = {
  cutout: Blob; // PNG with a transparent background
  width: number;
  height: number;
  points: Record<Joint, Point>;
};

const KEY = "me"; // item ids are long random strings, so this can't clash

export function getMe(): Promise<Me | undefined> {
  return run<Me | undefined>("readonly", (store) => store.get(KEY));
}

export async function saveMe(me: Me): Promise<void> {
  await run("readwrite", (store) => store.put(me, KEY));
}

export async function deleteMe(): Promise<void> {
  await run("readwrite", (store) => store.delete(KEY));
}
