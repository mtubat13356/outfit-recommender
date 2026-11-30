import "dotenv/config";
import { prisma } from "../lib/prisma";
import { clothing } from "../data/clothing";

async function main() {
  // Safety: seeding replaces everything, so refuse if there are real clothes
  const own = await prisma.clothingItem.count({
    where: { id: { notIn: clothing.map((item) => item.id) } },
  });
  if (own > 0) {
    throw new Error(`Not seeding: it would delete ${own} item(s) of your own from the closet.`);
  }

  // Start fresh so running the seed twice doesn't create duplicates
  await prisma.clothingItem.deleteMany();

  const result = await prisma.clothingItem.createMany({ data: clothing });
  console.log(`Seeded ${result.count} clothing items.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
