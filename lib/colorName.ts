// Turns one pixel (0-255 each) into a simple color word.
export function colorName(r: number, g: number, b: number): string {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const light = (max + min) / 2;
  const chroma = max - min; // how colorful: 0 = grey

  if (chroma < 0.1) return light < 0.24 ? "black" : light > 0.8 ? "white" : "grey";
  if (light < 0.12) return "black";

  // Hue: position on the color wheel, 0-360 degrees
  const [R, G, B] = [r / 255, g / 255, b / 255];
  let hue = max === R ? (G - B) / chroma : max === G ? (B - R) / chroma + 2 : (R - G) / chroma + 4;
  hue = (hue * 60 + 360) % 360;

  if (hue < 15 || hue >= 345) return light > 0.7 ? "pink" : light < 0.22 ? "brown" : "red";
  if (hue < 48) return light > 0.65 ? "beige" : chroma > 0.65 ? "orange" : "brown";
  if (hue < 70) return light > 0.65 && chroma < 0.35 ? "beige" : "yellow";
  if (hue < 165) return "green";
  if (hue < 255) return light < 0.22 ? "navy" : "blue";
  return hue < 290 ? "purple" : "pink";
}

// The most common color word in RGBA pixel data
export function mainColor(pixels: Uint8ClampedArray): string {
  const counts = new Map<string, number>();
  for (let i = 0; i < pixels.length; i += 4) {
    const name = colorName(pixels[i], pixels[i + 1], pixels[i + 2]);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "grey";
}
