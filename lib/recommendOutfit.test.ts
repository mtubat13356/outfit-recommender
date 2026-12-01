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

describe("recommendOutfit with layers", () => {
  const tank = item({ name: "Tank", minTemp: 72, maxTemp: 104 });
  const jeans = item({ name: "Jeans", category: "bottom", color: "blue", minTemp: 20, maxTemp: 90 });
  const shoes = item({ name: "Shoes", category: "shoes", minTemp: 20, maxTemp: 100 });
  const jacket = item({ name: "Jacket", category: "jacket", color: "black", minTemp: 40, maxTemp: 64 });
  const base = [tank, jeans, shoes, jacket];

  it("wears the tank alone at 80°F", () => {
    const outfit = recommendOutfit(base, "casual", 80);
    expect(outfit?.top).toBe(tank);
    expect(outfit?.jacket).toBeNull();
  });

  it("wears the tank under a jacket at 45°F", () => {
    const outfit = recommendOutfit(base, "casual", 45);
    expect(outfit?.top).toBe(tank);
    expect(outfit?.jacket).toBe(jacket);
  });

  it("won't wear the tank uncovered at 67°F, but will under a jacket good to 70°F", () => {
    expect(recommendOutfit(base, "casual", 67)).toBeNull();
    const spring = item({ name: "Spring jacket", category: "jacket", minTemp: 50, maxTemp: 70 });
    expect(recommendOutfit([...base, spring], "casual", 67)?.jacket).toBe(spring);
  });

  it("prefers a layer in a different color from the bottom", () => {
    const blue = item({ name: "Blue hoodie", category: "sweatshirt", color: "blue", minTemp: 35, maxTemp: 64 });
    const grey = item({ name: "Grey hoodie", category: "sweatshirt", color: "grey", minTemp: 35, maxTemp: 64 });
    expect(recommendOutfit([tank, jeans, shoes, blue, grey], "casual", 60)?.sweatshirt).toBe(grey);
  });

  it("ignores layers that don't suit the occasion", () => {
    const sporty = base.map((i) => (i === jacket ? i : { ...i, occasions: ["sport"] }));
    expect(recommendOutfit(sporty, "sport", 45)).toBeNull();
  });

  it("still requires bottoms to fit the temperature", () => {
    const shorts = item({ name: "Shorts", category: "bottom", minTemp: 68, maxTemp: 104 });
    expect(recommendOutfit([tank, shorts, shoes, jacket], "casual", 45)).toBeNull();
  });
});
