import type { Category } from "@/data/clothing";

export type Garment = {
  kind: string;
  category: Category;
  minTemp: number; // °F
  maxTemp: number; // °F
  occasions: string[];
};

// What kind of clothing it is decides the section it goes in and the weather
// it suits, so nobody has to type temperatures. Adjust the ranges to taste.
export const GARMENTS: Garment[] = [
  { kind: "Tank top", category: "top", minTemp: 72, maxTemp: 104, occasions: ["casual", "school", "sport"] },
  { kind: "Short-sleeve top", category: "top", minTemp: 62, maxTemp: 95, occasions: ["casual", "school"] },
  { kind: "Long-sleeve top", category: "top", minTemp: 40, maxTemp: 72, occasions: ["casual", "school", "work"] },
  { kind: "Sweatshirt or hoodie", category: "sweatshirt", minTemp: 35, maxTemp: 64, occasions: ["casual", "school", "sport"] },
  { kind: "Knit sweater", category: "sweatshirt", minTemp: 23, maxTemp: 58, occasions: ["casual", "school", "work"] },
  { kind: "Light jacket", category: "jacket", minTemp: 40, maxTemp: 64, occasions: ["casual", "school", "work"] },
  { kind: "Winter coat", category: "jacket", minTemp: 14, maxTemp: 45, occasions: ["casual", "school", "work", "formal"] },
  { kind: "Jeans", category: "bottom", minTemp: 23, maxTemp: 78, occasions: ["casual", "school"] },
  { kind: "Trousers", category: "bottom", minTemp: 23, maxTemp: 82, occasions: ["casual", "school", "work", "formal"] },
  { kind: "Leggings or sweatpants", category: "bottom", minTemp: 14, maxTemp: 72, occasions: ["casual", "sport"] },
  { kind: "Skirt", category: "bottom", minTemp: 60, maxTemp: 100, occasions: ["casual", "school", "work"] },
  { kind: "Shorts", category: "bottom", minTemp: 68, maxTemp: 104, occasions: ["casual", "sport"] },
  { kind: "Sneakers", category: "shoes", minTemp: 32, maxTemp: 100, occasions: ["casual", "school", "sport"] },
  { kind: "Dress shoes", category: "shoes", minTemp: 23, maxTemp: 90, occasions: ["work", "formal"] },
  { kind: "Boots", category: "shoes", minTemp: 14, maxTemp: 60, occasions: ["casual", "school", "work"] },
  { kind: "Sandals", category: "shoes", minTemp: 70, maxTemp: 104, occasions: ["casual"] },
];
