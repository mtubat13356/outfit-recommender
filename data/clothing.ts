// The one list of categories. Everything else (form, wardrobe, closet, API)
// reads it, so adding a category here updates them all. The database enum in
// prisma/schema.prisma has to match it.
export const CATEGORIES = [
  { category: "top", emoji: "👕", label: "Top", plural: "Tops" },
  { category: "sweatshirt", emoji: "🧶", label: "Sweatshirt", plural: "Sweatshirts" },
  { category: "jacket", emoji: "🧥", label: "Jacket", plural: "Jackets" },
  { category: "bottom", emoji: "👖", label: "Bottom", plural: "Jeans & bottoms" },
  { category: "shoes", emoji: "👟", label: "Shoes", plural: "Shoes" },
] as const;

export type Category = (typeof CATEGORIES)[number]["category"];

// A type guard: when this returns true, TypeScript knows value is a Category.
export function isCategory(value: unknown): value is Category {
  return CATEGORIES.some(({ category }) => category === value);
}

export type ClothingItem = {
  id: string;
  name: string;
  category: Category;
  color: string;
  occasions: string[];
  minTemp: number; // °F
  maxTemp: number; // °F
};

export const clothing: ClothingItem[] = [
  // ----- Tops -----
  {
    id: "grey-hoodie",
    name: "Grey Hoodie",
    category: "top",
    color: "grey",
    occasions: ["casual", "school"],
    minTemp: 41,
    maxTemp: 64,
  },
  {
    id: "white-tee",
    name: "White T-Shirt",
    category: "top",
    color: "white",
    occasions: ["casual", "school", "sport"],
    minTemp: 64,
    maxTemp: 95,
  },
  {
    id: "light-blue-shirt",
    name: "Light Blue Button-Down Shirt",
    category: "top",
    color: "blue",
    occasions: ["work", "formal"],
    minTemp: 54,
    maxTemp: 82,
  },
  {
    id: "black-sweater",
    name: "Black Knit Sweater",
    category: "top",
    color: "black",
    occasions: ["casual", "work", "formal"],
    minTemp: 23,
    maxTemp: 54,
  },
  {
    id: "red-polo",
    name: "Red Polo Shirt",
    category: "top",
    color: "red",
    occasions: ["casual", "work"],
    minTemp: 61,
    maxTemp: 86,
  },

  // ----- Bottoms -----
  {
    id: "blue-jeans",
    name: "Blue Jeans",
    category: "bottom",
    color: "blue",
    occasions: ["casual", "school"],
    minTemp: 23,
    maxTemp: 75,
  },
  {
    id: "black-trousers",
    name: "Black Dress Trousers",
    category: "bottom",
    color: "black",
    occasions: ["work", "formal"],
    minTemp: 32,
    maxTemp: 79,
  },
  {
    id: "khaki-chinos",
    name: "Khaki Chinos",
    category: "bottom",
    color: "beige",
    occasions: ["casual", "work", "school"],
    minTemp: 46,
    maxTemp: 82,
  },
  {
    id: "grey-shorts",
    name: "Grey Athletic Shorts",
    category: "bottom",
    color: "grey",
    occasions: ["sport", "casual"],
    minTemp: 68,
    maxTemp: 100,
  },
  {
    id: "denim-shorts",
    name: "Denim Shorts",
    category: "bottom",
    color: "blue",
    occasions: ["casual"],
    minTemp: 72,
    maxTemp: 100,
  },

  // ----- Shoes -----
  {
    id: "white-sneakers",
    name: "White Sneakers",
    category: "shoes",
    color: "white",
    occasions: ["casual", "school"],
    minTemp: 41,
    maxTemp: 95,
  },
  {
    id: "black-dress-shoes",
    name: "Black Leather Dress Shoes",
    category: "shoes",
    color: "black",
    occasions: ["work", "formal"],
    minTemp: 23,
    maxTemp: 86,
  },
  {
    id: "running-shoes",
    name: "Running Shoes",
    category: "shoes",
    color: "grey",
    occasions: ["sport", "casual"],
    minTemp: 32,
    maxTemp: 100,
  },
  {
    id: "brown-boots",
    name: "Brown Boots",
    category: "shoes",
    color: "brown",
    occasions: ["casual", "work"],
    minTemp: 14,
    maxTemp: 59,
  },
  {
    id: "sandals",
    name: "Sandals",
    category: "shoes",
    color: "brown",
    occasions: ["casual"],
    minTemp: 75,
    maxTemp: 104,
  },
];
