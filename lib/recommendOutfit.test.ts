import { describe, expect, it } from "vitest";
import type { ClothingItem } from "@/data/clothing";
import { layerChoices, recommendOutfit } from "@/lib/recommendOutfit";

// Helper: builds a fake clothing item. Pass only the fields a test cares
// about; everything else gets a sensible default. We use small fake
// wardrobes instead of data/clothing.ts, so editing the sample data
// never breaks these tests.
function item(overrides: Partial<ClothingItem>): ClothingItem {
  return {
    id: overrides.name ?? "item",
    name: "Item",
    category: "top",
    color: "white",
    occasions: ["casual"],
    minTemp: 0,
    maxTemp: 30,
    ...overrides,
  };
}

describe("recommendOutfit", () => {
  it("returns one top, one bottom and one shoe when everything fits", () => {
    // Arrange: build the input
    const wardrobe = [
      item({ name: "Tee", category: "top" }),
      item({ name: "Jeans", category: "bottom", color: "blue" }),
      item({ name: "Boots", category: "shoes", color: "brown" }),
    ];

    // Act: run the code being tested
    const outfit = recommendOutfit(wardrobe, "casual", 20);

    // Assert: check the result
    expect(outfit).not.toBeNull();
    expect(outfit?.top.name).toBe("Tee");
    expect(outfit?.bottom.name).toBe("Jeans");
    expect(outfit?.shoe.name).toBe("Boots");
  });

  it("ignores clothes that are too warm or too cold for the temperature", () => {
    const wardrobe = [
      item({ name: "Winter Coat", category: "top", minTemp: -10, maxTemp: 5 }),
      item({ name: "Tee", category: "top", minTemp: 15, maxTemp: 35 }),
      item({ name: "Jeans", category: "bottom", color: "blue" }),
      item({ name: "Boots", category: "shoes", color: "brown" }),
    ];

    const outfit = recommendOutfit(wardrobe, "casual", 25);

    expect(outfit?.top.name).toBe("Tee"); // the coat is too warm for this temperature
  });

  it("returns null when there are no shoes", () => {
    const wardrobe = [
      item({ name: "Tee", category: "top" }),
      item({ name: "Jeans", category: "bottom", color: "blue" }),
    ];

    const outfit = recommendOutfit(wardrobe, "casual", 20);

    expect(outfit).toBeNull();
  });

  it("prefers black or brown shoes", () => {
    const wardrobe = [
      item({ name: "Tee", category: "top" }), // white (default)
      item({ name: "Jeans", category: "bottom", color: "blue" }),
      item({ name: "Sneakers", category: "shoes" }), // white (default)
      item({ name: "Boots", category: "shoes", color: "brown" }),
    ];

    const outfit = recommendOutfit(wardrobe, "casual", 20);

    expect(outfit?.shoe.name).toBe("Boots");
  });
});

describe("layerChoices (the user's layering rule)", () => {
  const sweatshirts = ["A", "B", "C"].map((name) =>
    item({ name, category: "sweatshirt", minTemp: 35, maxTemp: 64 })
  );
  const jacket = item({ name: "Jacket", category: "jacket", minTemp: 40, maxTemp: 64 });
  const coat = item({ name: "Coat", category: "jacket", minTemp: 14, maxTemp: 45 });
  const none = [{ sweatshirt: null, jacket: null }];

  it("75°F: no layer", () => {
    expect(layerChoices(75, sweatshirts, [jacket])).toEqual(none);
  });

  it("60°F: each sweatshirt or the jacket, never both", () => {
    const choices = layerChoices(60, sweatshirts, [jacket]);
    expect(choices).toHaveLength(4);
    expect(choices.every((c) => (c.sweatshirt === null) !== (c.jacket === null))).toBe(true);
  });

  it("45°F: just a jacket", () => {
    expect(layerChoices(45, sweatshirts, [jacket])).toEqual([{ sweatshirt: null, jacket }]);
  });

  it("30°F: every sweatshirt under the coat, though 30 is below the sweatshirts' range", () => {
    const choices = layerChoices(30, sweatshirts, [jacket, coat]);
    expect(choices).toHaveLength(3);
    expect(choices.every((c) => c.sweatshirt !== null && c.jacket === coat)).toBe(true);
  });

  it("switches at 70, 55 and 40, including in-between temperatures", () => {
    const warm = item({ name: "Warm", category: "jacket", minTemp: 0, maxTemp: 100 });
    expect(layerChoices(70, sweatshirts, [warm])).toEqual(none);
    expect(layerChoices(69.5, sweatshirts, [warm])).toEqual([{ sweatshirt: null, jacket: warm }]);
    expect(layerChoices(55, sweatshirts, [warm])).toHaveLength(4);
    expect(layerChoices(54.5, sweatshirts, [warm])).toHaveLength(1);
    expect(layerChoices(40, sweatshirts, [warm])).toHaveLength(1);
    expect(layerChoices(39.5, sweatshirts, [warm])).toHaveLength(3);
  });

  it("goes without a layer when none fits", () => {
    expect(layerChoices(67, sweatshirts, [jacket])).toEqual(none);
    expect(layerChoices(30, sweatshirts, [jacket])).toEqual(none);
    expect(layerChoices(30, [], [coat])).toEqual(none);
  });
});
