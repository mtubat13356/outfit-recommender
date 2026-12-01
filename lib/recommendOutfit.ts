import type { ClothingItem } from "@/data/clothing";

export type Outfit = {
  top: ClothingItem;
  bottom: ClothingItem;
  shoe: ClothingItem;
  sweatshirt: ClothingItem | null;
  jacket: ClothingItem | null;
};

function scoreOutfit(top: ClothingItem, bottom: ClothingItem, shoe: ClothingItem): number {
  let score = 0;

  // Rule 1: top and bottom are different colors → +1
  if (top.color !== bottom.color) {
    score += 1;
  }

  // Rule 2: shoes are black or brown → +1
  if (shoe.color === "black" || shoe.color === "brown") {
    score += 1;
  }

  // Rule 3: brown shoes with black bottoms → -1
  if (shoe.color === "brown" && bottom.color === "black") {
    score -= 1;
  }

  return score;
}

// Is this temperature inside the item's range? (Both edges count.)
function fits(item: ClothingItem, temperature: number): boolean {
  return temperature >= item.minTemp && temperature <= item.maxTemp;
}

export type Layers = { sweatshirt: ClothingItem | null; jacket: ClothingItem | null };

// Every way to layer at this temperature. Only the OUTERMOST layer has to fit
// the temperature. The rule is the user's; they wrote the 60°F and 30°F conditions.
// Pass in only sweatshirts and jackets that suit the occasion.
export function layerChoices(
  temperature: number,
  sweatshirts: ClothingItem[],
  jackets: ClothingItem[]
): Layers[] {
  const choices: Layers[] = [];

  if (temperature >= 70) {
    // No layer: handled by the fallback below
  } else if (temperature >= 55) {
    // A sweatshirt or a jacket
    for (const sweatshirt of sweatshirts) {
      if (fits(sweatshirt, temperature)) {
        choices.push({ sweatshirt: sweatshirt, jacket: null });
      }
    }
    for (const jacket of jackets) {
      if (fits(jacket, temperature)) {
        choices.push({ sweatshirt: null, jacket: jacket });
      }
    }
  } else if (temperature >= 40) {
    // A jacket
    for (const jacket of jackets) {
      if (fits(jacket, temperature)) {
        choices.push({ sweatshirt: null, jacket: jacket });
      }
    }
  } else {
    // Both: the jacket is outermost, so only it has to fit
    for (const sweatshirt of sweatshirts) {
      for (const jacket of jackets) {
        if (fits(jacket, temperature)) {
          choices.push({ sweatshirt: sweatshirt, jacket: jacket });
        }
      }
    }
  }

  // Warm enough for no layer, or nothing fits: go without
  if (choices.length === 0) {
    choices.push({ sweatshirt: null, jacket: null });
  }
  return choices;
}

// Layer rule: the layer you can see is a different color from the bottom → +1
function scoreLayers({ sweatshirt, jacket }: Layers, bottom: ClothingItem): number {
  const outermost = jacket ?? sweatshirt; // ?? means "or, if that's null, ..."
  return outermost !== null && outermost.color !== bottom.color ? 1 : 0;
}

export function recommendOutfit(
  clothing: ClothingItem[],
  occasion: string,
  temperature: number
) {
  // Part A: occasion only. Temperature is checked later, because whether a
  // top has to fit it depends on what's worn over the top.
  const suitable = clothing.filter((item) => item.occasions.includes(occasion));

  // Part B: split into the categories. Nothing covers bottoms and shoes.
  const tops = suitable.filter((item) => item.category === "top");
  const bottoms = suitable.filter((item) => item.category === "bottom" && fits(item, temperature));
  const shoes = suitable.filter((item) => item.category === "shoes" && fits(item, temperature));
  const sweatshirts = suitable.filter((item) => item.category === "sweatshirt");
  const jackets = suitable.filter((item) => item.category === "jacket");

  // Part C: every way to layer
  const layers = layerChoices(temperature, sweatshirts, jackets);

  // Part D: try every combination, keep the highest score
  let best: Outfit | null = null;
  let bestScore = -Infinity;

  for (const top of tops) {
    for (const bottom of bottoms) {
      for (const shoe of shoes) {
        for (const { sweatshirt, jacket } of layers) {
          // With nothing over it, the top has to fit the temperature itself
          const noLayer = sweatshirt === null && jacket === null;
          if (noLayer && !fits(top, temperature)) continue;

          const score =
            scoreOutfit(top, bottom, shoe) + scoreLayers({ sweatshirt, jacket }, bottom);
          if (score > bestScore) {
            bestScore = score;
            best = { top, bottom, shoe, sweatshirt, jacket };
          }
        }
      }
    }
  }

  return best;
}
