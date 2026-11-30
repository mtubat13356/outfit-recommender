import type { Category } from "@/data/clothing";

export type Garment = {
  kind: string;
  category: Category;
  minTemp: number; // °F
  maxTemp: number; // °F
};

// What kind of clothing it is decides the section it goes in and the weather
// it suits, so nobody has to type temperatures. Adjust the ranges to taste.
export const GARMENTS: Garment[] = [
  { kind: "Tank top", category: "top", minTemp: 72, maxTemp: 104 },
  { kind: "Short-sleeve top", category: "top", minTemp: 62, maxTemp: 95 },
  { kind: "Long-sleeve top", category: "top", minTemp: 40, maxTemp: 72 },
  { kind: "Sweatshirt or hoodie", category: "sweatshirt", minTemp: 35, maxTemp: 64 },
  { kind: "Knit sweater", category: "sweatshirt", minTemp: 23, maxTemp: 58 },
  { kind: "Light jacket", category: "jacket", minTemp: 40, maxTemp: 64 },
  { kind: "Winter coat", category: "jacket", minTemp: 14, maxTemp: 45 },
  { kind: "Jeans", category: "bottom", minTemp: 23, maxTemp: 78 },
  { kind: "Trousers", category: "bottom", minTemp: 23, maxTemp: 82 },
  { kind: "Leggings or sweatpants", category: "bottom", minTemp: 14, maxTemp: 72 },
  { kind: "Skirt", category: "bottom", minTemp: 60, maxTemp: 100 },
  { kind: "Shorts", category: "bottom", minTemp: 68, maxTemp: 104 },
  { kind: "Sneakers", category: "shoes", minTemp: 32, maxTemp: 100 },
  { kind: "Dress shoes", category: "shoes", minTemp: 23, maxTemp: 90 },
  { kind: "Boots", category: "shoes", minTemp: 14, maxTemp: 60 },
  { kind: "Sandals", category: "shoes", minTemp: 70, maxTemp: 104 },
];
