// Copies the in-browser AI runtimes into public/ so the browser can load them.
// Runs automatically before `npm run dev` and `npm run build`.
import { copyFileSync, mkdirSync } from "node:fs";

function copy(from, to, files) {
  mkdirSync(to, { recursive: true });
  for (const file of files) copyFileSync(`${from}/${file}`, `${to}/${file}`);
}

copy("node_modules/onnxruntime-web/dist", "public/ort", [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
]);
copy("node_modules/@mediapipe/tasks-vision/wasm", "public/mediapipe", [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
]);
