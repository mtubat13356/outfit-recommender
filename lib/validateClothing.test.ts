import { describe, expect, it } from "vitest";
import { validateClothingInput } from "@/lib/validateClothing";

const good = { name: " Blue Jeans ", category: "bottom", color: "Blue", occasions: ["casual"], minTemp: 23, maxTemp: 78 };

describe("validateClothingInput", () => {
  it("accepts a valid item, tidies it, and drops extra fields", () => {
    const result = validateClothingInput({ ...good, id: "hacked" });
    expect(result).toEqual({ ok: true, data: { ...good, name: "Blue Jeans", color: "blue" } });
  });

  it.each([
    ["not an object", null],
    ["blank name", { ...good, name: "  " }],
    ["unknown category", { ...good, category: "hat" }],
    ["blank color", { ...good, color: "" }],
    ["non-text occasion", { ...good, occasions: [1] }],
    ["fractional temperature", { ...good, minTemp: 1.5 }],
    ["min above max", { ...good, minTemp: 90 }],
  ])("rejects %s", (_, input) => {
    expect(validateClothingInput(input).ok).toBe(false);
  });
});
