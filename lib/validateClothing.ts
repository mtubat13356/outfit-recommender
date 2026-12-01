import { CATEGORIES, isCategory, type ClothingItem } from "@/data/clothing";

// What a valid POST body looks like: a ClothingItem without the id
// (the database generates it).
export type ClothingInput = Omit<ClothingItem, "id">;

// A discriminated union: check `ok` and TypeScript knows which shape you have.
export type ValidationResult =
  | { ok: false; error: string }
  | { ok: true; data: ClothingInput };

// Written by the user. `unknown` means "could be anything": TypeScript
// won't let us use a value until we've checked what it is.
export function validateClothingInput(body: unknown): ValidationResult {
  const fail = (error: string): ValidationResult => ({ ok: false, error });

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return fail("Body must be a JSON object");
  }
  const { name, category, color, occasions, minTemp, maxTemp } = body as Record<string, unknown>;

  if (typeof name !== "string" || name.trim() === "") return fail("name is required");

  if (!isCategory(category)) {
    return fail(`category must be one of: ${CATEGORIES.map((c) => c.category).join(", ")}`);
  }

  if (typeof color !== "string" || color.trim() === "") return fail("color is required");

  if (!Array.isArray(occasions)) return fail("occasions must be an array");

  if (!occasions.every((o) => typeof o === "string")) return fail("every occasion must be a string");

  if (
    typeof minTemp !== "number" ||
    typeof maxTemp !== "number" ||
    !Number.isInteger(minTemp) ||
    !Number.isInteger(maxTemp)
  ) {
    return fail("minTemp and maxTemp must be whole numbers");
  }

  if (minTemp > maxTemp) return fail("minTemp cannot be greater than maxTemp");

  // Everything is checked, so TypeScript now knows each field's real type.
  // Only these fields are kept; anything extra in the body is dropped.
  return {
    ok: true,
    data: {
      name: name.trim(),
      category,
      color: color.trim().toLowerCase(),
      occasions,
      minTemp,
      maxTemp,
    },
  };
}
