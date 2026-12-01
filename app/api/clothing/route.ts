import { prisma } from "@/lib/prisma";
import { serverError } from "@/lib/serverError";
import { localOnly } from "@/lib/localOnly";
import { validateClothingInput } from "@/lib/validateClothing";

// GET /api/clothing → every clothing item in the database, as JSON
export async function GET() {
  const blocked = localOnly();
  if (blocked !== null) return blocked;

  try {
    const items = await prisma.clothingItem.findMany({
      orderBy: [{ category: "asc" }, { name: "asc" }],
    });
    return Response.json(items);
  } catch (error) {
    return serverError("GET /api/clothing", error);
  }
}

// POST /api/clothing → create one clothing item from a JSON body
export async function POST(request: Request) {
  const blocked = localOnly();
  if (blocked !== null) return blocked;

  // 1. Read the body. Invalid JSON makes request.json() throw.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  // 2. Validate. `result.ok` tells TypeScript which shape we have.
  const result = validateClothingInput(body);
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  // 3. Save. result.data is fully typed, with no `any` anywhere.
  try {
    const item = await prisma.clothingItem.create({ data: result.data });
    return Response.json(item, { status: 201 });
  } catch (error) {
    return serverError("POST /api/clothing", error);
  }
}
