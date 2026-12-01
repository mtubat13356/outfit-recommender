import { describe, expect, it } from "vitest";
import { measure, place, type Shape } from "@/lib/fit";

// A simple standing body: shoulders 100 apart, torso 150 tall
const body = {
  leftShoulder: { x: 250, y: 200 },
  rightShoulder: { x: 150, y: 200 },
  leftHip: { x: 230, y: 350 },
  rightHip: { x: 170, y: 350 },
  leftKnee: { x: 230, y: 480 },
  rightKnee: { x: 170, y: 480 },
  leftAnkle: { x: 230, y: 600 },
  rightAnkle: { x: 170, y: 600 },
};
const shape: Shape = { width: 100, height: 120, shoulderRow: 0, centerX: 50, bodyWidth: 100, hem: 119, pair: false };

describe("place", () => {
  it("centers a top on the body, from the shoulders to about the hips", () => {
    const [p] = place("top", shape, body);
    expect(p.x + p.width / 2).toBeCloseTo(200);
    expect(p.y).toBeLessThan(200);
    expect(p.y + p.height).toBeGreaterThan(320);
    expect(p.y + p.height).toBeLessThan(400);
  });

  it("makes outer layers bigger than inner ones", () => {
    const width = (c: "top" | "sweatshirt" | "jacket") => place(c, shape, body)[0].width;
    expect(width("sweatshirt")).toBeGreaterThan(width("top"));
    expect(width("jacket")).toBeGreaterThan(width("sweatshirt"));
  });

  it("ends long pants at the ankles and shorts above the knees", () => {
    const [jeans] = place("bottom", { ...shape, height: 220 }, body);
    expect(jeans.y + jeans.height).toBeCloseTo(600);
    const [shorts] = place("bottom", { ...shape, height: 70 }, body);
    expect(shorts.y + shorts.height).toBeLessThan(480);
  });

  it("uses one shoe for both feet, but a pair only once", () => {
    expect(place("shoes", shape, body).map((p) => p.mirror)).toEqual([true, false]);
    expect(place("shoes", { ...shape, pair: true }, body)).toHaveLength(1);
  });

  it("applies the user's adjustment in shoulder-widths", () => {
    const [a] = place("top", shape, body);
    const [b] = place("top", shape, body, { dx: 0.5, dy: 0, scale: 1 });
    expect(b.x - a.x).toBeCloseTo(50);
  });
});

describe("measure", () => {
  // Draws a picture from text: # is solid
  const draw = (rows: string[]) =>
    measure(rows.join("").split("").map((c) => (c === "#" ? 255 : 0)), rows[0].length, rows.length);

  it("ignores sleeves when measuring the body", () => {
    expect(draw(["#########", "#########", "#.#####.#", "#.#####.#", "#.#####.#"]).bodyWidth).toBe(5);
  });

  it("finds the shoulders below a hood", () => {
    expect(draw(["...###...", "...###...", "#########", "#.#####.#", "#.#####.#", "#.#####.#"]).shoulderRow).toBe(2);
  });

  it("recognizes a pair", () => {
    expect(draw(["###..###", "###..###"]).pair).toBe(true);
    expect(draw(["########", "###..###"]).pair).toBe(false);
  });
});
