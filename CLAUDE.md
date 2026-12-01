@AGENTS.md

# Outfit Recommendation Platform

A full-stack app that recommends outfits based on weather, occasion, and the
clothes in the user's wardrobe. Built by a student preparing for SWE
internships, so **learning is the main goal**, not just working code.

Stack: Next.js (App Router) + TypeScript + Tailwind. Later: PostgreSQL + Prisma,
a weather API, AWS deployment.

## Working rules (follow these every session)

- The user wants to **fully understand** the project, not just have it built.
- Work in **small steps**. Before writing code, explain in plain language what
  we're about to build and why.
- After each step, explain the key concepts involved (e.g. what a Route Handler
  is, why something is typed a certain way), then **stop and wait** for the user
  before moving on.
- **Recommendation algorithm (`lib/recommendOutfit.ts`): do NOT write it for
  the user.** Let them write it first; give hints and feedback, and only
  reveal more of the answer when they ask.
- Occasionally ask a quick question to check understanding.
- **Commit and push to GitHub at the end of each completed step**
  (remote `origin` = git@github.com:mtubat13356/outfit-recommender.git, branch
  `main`, SSH auth). Briefly explain the git commands used. Never commit `.env`.

## Plan

### Phase 1 – Frontend + algorithm (local data only, no database yet)
1. Set up Next.js + Tailwind
2. Sample wardrobe data in `data/clothing.ts` using this type:
   `{ id, name, category: "top" | "bottom" | "shoes", color, occasions: string[], minTemp, maxTemp }`
3. Occasion and temperature selectors
4. Algorithm in `lib/recommendOutfit.ts`: filter by occasion + temperature, then
   score top/bottom/shoe combinations with simple color rules (user writes it)
5. Display the generated outfit

### Phase 2 – Database + API
PostgreSQL + Prisma, `ClothingItem` model, GET/POST clothing endpoints, outfit
recommendation endpoint, connect frontend to API.

### Phase 3 – Real features
Weather API, add/remove clothing, error handling, tests.

### Phase 4 – Ship it
GitHub, AWS hosting, production database, README with screenshots.

### Phase 5 – "Paper doll" closet built from the user's real body (after deploy)
In progress (user moved it ahead of deploying). Goal: a Clueless-style closet screen where recommended
outfits are layered onto a figure made from the user's own full-body photo, not a
generic drawn figure.

1. **Body photo:** one full-body photo against a plain white wall. Background
   removed in the browser with MediaPipe (`@mediapipe/tasks-vision`, chosen over
   `@imgly/background-removal`: AGPL, Next 15 only), leaving the cutout.
2. **Figure style**: user chose (a). Options were (a) real cutout photo, (b) flat one-color
   silhouette made from the cutout, or (c) traced SVG outline (e.g. Potrace).
3. **Body landmarks:** in-browser pose detection (e.g. MediaPipe Pose) finds
   shoulders, hips, ankles; save those points.
4. **Clothing photos:** flat-lay photo of each top, bottom, and pair of shoes;
   backgrounds removed the same way.
5. **Layering:** scale and position each clothing cutout from the landmarks:
   tops shoulders→waist, bottoms hips→ankles, shoes at the feet.

**User's vision (Nov 30, 2026):** upload photos of the whole closet, shown as picture
sections for tops, jeans/bottoms, sweatshirts, jackets and shoes; upload a photo of
yourself; the app puts the chosen clothes on you. Decided:
sweatshirts and jackets are optional layers over top + bottom + shoes (the user writes
the layering rule); clothing photos are stored in the browser (IndexedDB) and shown as
tiles inside "My wardrobe". Steps: A categories, B clothing photos, C clothing cutouts
(test color-based removal first), D body photo cutout, E try-on, F Dress me.

Constraints:
- **Free only:** no paid APIs, no per-image costs. (Open question for later: where
  clothing photos are stored. S3 costs a little after the AWS credits end, so
  decide between S3 and on-device storage when we get there.)
- **Privacy:** the body photo stays on the user's device. Never upload it to the
  database or commit it to GitHub; add its storage folder to `.gitignore`.
- **Known limit:** clothes scale to the user's proportions but don't drape like
  fabric. That's intended: a precise paper doll, not a realistic try-on.
- **Before installing anything, check the current versions + docs** of these
  libraries (they may have changed).
- Keep teaching as in earlier phases: explain key ideas, let the user write parts.

Photo tips to remind the user of at that point: stand straight facing the
camera, arms slightly away from sides, fitted clothes that contrast with the
wall, whole body in frame, camera at about waist height, even lighting.

## Progress
- [x] Phase 1, step 1: Next.js + Tailwind scaffolded (Next 16, React 19, Tailwind v4).
  `npm run build` passes. Node 26 is installed via nvm (default alias). An old
  system Node 20.15 still exists at /usr/local/bin/node and breaks Tailwind; in
  scripted shells, run `. ~/.nvm/nvm.sh && nvm use 26` first. If the build fails
  with `require() of ES Module`, delete `.next/` (stale cache) and rebuild.
- [x] Phase 1, step 2: `data/clothing.ts`. The user wrote the `ClothingItem` type
  themselves; 15 sample items (5 tops, 5 bottoms, 5 shoes). Occasions used:
  casual, school, work, formal, sport. Colors are simple lowercase words.
- [x] Phase 1, step 3: `components/OutfitControls.tsx` (Client Component, useState
  for occasion + temperature, dropdown + slider -10..40). `app/page.tsx` renders it.
- [x] Phase 1, step 4: `lib/recommendOutfit.ts` written by the user via hints:
  filter → group → `scoreOutfit` (their 3 color rules) → nested loops keep best
  (ties: first found wins). Returns `{ top, bottom, shoe }` or `null`.
- [x] Phase 1, step 5: `components/OutfitCard.tsx` shows an `Outfit`; `OutfitControls`
  derives `outfit` from state (no extra useState). User wrote the null check.
  `Outfit` type exported from `lib/recommendOutfit.ts`. **Phase 1 complete.**
- [x] Phase 2, step 1: PostgreSQL 18 via Postgres.app (must be open/running).
  Local DB `outfit_recommender`, user `medhatubati`, no password, port 5432.
  CLI tools at /Applications/Postgres.app/Contents/Versions/latest/bin (not on PATH).
- [x] Phase 2, step 2: Prisma 7.10.1 (pinned; npm "latest" is an 8.0 RC, avoid).
  Config is `prisma7.config.ts` (generated name), schema `prisma/schema.prisma`,
  client output `generated/prisma` (gitignored), `@prisma/adapter-pg` installed.
  User wrote `Category` enum + `ClothingItem` model. No migration run yet.
- [x] Phase 2, step 3: migration `init` applied (table + enum). `npx prisma generate`
  must be run after schema changes (not automatic in Prisma 7). Shared client in
  `lib/prisma.ts` (PrismaPg adapter, globalThis singleton). Seed: `npx prisma db seed`
  runs `tsx prisma/seed.ts` (deleteMany + createMany from data/clothing.ts).
- [x] Phase 2, step 4: `app/api/clothing/route.ts` GET → `findMany` ordered by
  category, name. DB query makes it run per request (Cache Components on).
  Tested by calling GET() via tsx (`--env-file=.env --tsconfig tsconfig.json`,
  `.mts` for top-level await) to avoid dev-server cache while disk is low.
- [x] Phase 2, step 5: `POST /api/clothing` in the same route.ts. User wrote
  `validateClothingInput` (returns error string or null). Route: bad JSON / non-object
  → 400, validation error → 400 `{ error }`, else `create` with whitelisted fields
  (trimmed, color lowercased) → 201. Tested via tsx; reseed after tests.
- [x] Phase 2, step 6: `app/api/outfits/route.ts` GET `?occasion=&temperature=`
  (NextRequest `nextUrl.searchParams`; text → Number, NaN/missing → 400). Loads all
  items from DB, runs the user's `recommendOutfit` unchanged, returns outfit or null.
  tsx tests outside the project must import next via full node_modules path.
- [x] Phase 2, step 7: `OutfitControls` fetches `/api/outfits` in `useEffect`
  (deps occasion+temperature; `ignore` flag in cleanup prevents stale replies;
  outfit/loading/error state). data/clothing.ts now only used by seed + type.
  **Phase 2 complete.**
- [x] Phase 3, step 1: `app/api/weather/route.ts` GET `?city=` → Open-Meteo geocoding
  then forecast (`current=temperature_2m`), no API key, 5 s timeouts. Unknown city
  (no `results` key) → 404, upstream failure → 502. User wrote the JSON-digging lines.
  `OutfitControls` has a city form; result is clamped to -10..40 and sets the slider.
- [x] Phase 3, step 2a: `app/api/clothing/[id]/route.ts` DELETE (`params` is a Promise;
  deleteMany count 0 → 404, else 204). `components/Wardrobe.tsx` lists items with ✕.
  `components/OutfitApp.tsx` (client parent) owns `wardrobeVersion`, passed to both
  Wardrobe and OutfitControls (in its effect deps) so deletes refresh the outfit.
  Run `npx eslint .` before committing. (Seeding now refuses when the closet
  has the user's own items.)
- [x] Phase 3, step 2b: `components/AddItemForm.tsx` (inside Wardrobe, `onAdded={onChange}`).
  User wrote `toggleOccasion` (immutable add/remove). Number boxes kept as text,
  empty → null so the server rejects it. Shows server 400 messages.
- [x] Phase 3, step 3a: clothing POST validation takes `unknown` and returns a
  discriminated union `{ ok: false, error } | { ok: true, data: ClothingInput }`
  (`Omit<ClothingItem, "id">`). User fixed the category (=== checks) and temp
  (`typeof` + isInteger) lines. No `any` / eslint-disable left.
- [x] Phase 3, step 3b: `lib/serverError.ts` (console.error full error, vague JSON 500).
  Every Prisma call in routes is in try/catch. Tested by pointing DATABASE_URL at
  port 5999 in a tsx script (no need to stop Postgres).
- [x] Phase 3, step 4: Vitest 5.1.0 (`npm test` = `vitest run`, `npm run test:watch`).
  `vitest.config.mts` uses native `resolve.tsconfigPaths` (no plugin), env `node`.
  Needed `@types/node` 26 (Vitest 5 rejects @types/node 20). `lib/recommendOutfit.test.ts`:
  `item()` helper with defaults + 4 tests (fits, temperature filter, no shoes → null,
  Rule 2 brown shoes win). User asked to be shown the last two. **Phase 3 complete.**
- [x] Phase 4, step 1: README (features, stack, how it works, API table, setup,
  structure) + `.env.example` (`!.env.example` added to .gitignore). The user skipped
  the "What I learned" section for now: still an empty placeholder, to be written by them.
- [x] Phase 4, step 2: production database. **SUPERSEDED Nov 30, 2026: no RDS. The user
  chose option 1, each visitor's closet in their own browser; Amplify Hosting only.** The user
  saw 0 RDS databases in us-east-1 and us-east-2 (other regions not checked). Old notes: New-account Free plan = up to $200 credits for up
  to 6 months, then normal billing (~$15+/mo) until deleted. User must set a budget
  alert. Amplify docs list Next ≤15 officially; Next 16 reported working, so test.
  Known Amplify gotcha: SSR env vars exist at build but not runtime unless written
  to .env.production in the build step.
- [ ] Phase 4, step 3: deploy to AWS · step 4: screenshots in README
- Disk space: ~10 GB free (Nov 2026). Free space can vanish to macOS swap when RAM
  is full (hit 11 GB swap); a restart fixes it. Check `sysctl vm.swapusage` if `df` drops.
- [x] Phase 5, step 1: `components/Closet.tsx` flip screen. User wrote `step()`.
  (The stale-position bug after a delete was fixed in step E.)
- [x] Temperatures are Fahrenheit everywhere (DB, seed, weather API, UI; slider 14..104).
  Migration `temperatures_to_fahrenheit` converted existing rows. Older notes above
  that mention -10..40 are from the Celsius version.
- [x] Phase 5, step A: `CATEGORIES` in data/clothing.ts is the one shared list (form,
  wardrobe, closet, API validation); DB enum has sweatshirt + jacket. Restart `npm run dev`
  after `prisma generate`. `recommendOutfit` ignores the new categories until the user
  writes the layering rule; turn Grey Hoodie into a sweatshirt then, not before (casual
  55-60°F would lose its only top).
- [x] Phase 5, step A2: no temperature typing. `data/garments.ts` maps a garment type to
  category + °F range; AddItemForm has one Type dropdown and sends the same POST body.
  **Next (user wants AI to judge it):** after photo upload (B), an in-browser model reads
  the photo and preselects Type (and color); the user can correct it. Candidate, NOT yet
  installed or tested: `@huggingface/transformers` 4.x (Apache-2.0) +
  `Marqo/marqo-fashionSigLIP` (Apache-2.0); ship precomputed label embeddings so only the
  ~55-94 MB vision model downloads. Fallback: `Xenova/clip-vit-base-patch32` (MIT).
- [x] Phase 5, step B: clothing photos. `lib/photos.ts` (IndexedDB keyed by item id, shrunk
  to 900px JPEG), `components/ItemPhoto.tsx`, wardrobe picture tiles, photo picker in the
  add form, photos in Closet. Delete removes the photo. Tested end to end in headless Chrome.
  Photos are per browser and per address (localhost photos won't appear on the live site).
  **Next:** AI reads the photo and fills in Type (and color).
- [x] Phase 5, AI feasibility test (outside the app, nothing installed in the project):
  quantized FashionSigLIP (vision 94 MB) got 24/24 types right (6 user/home photos, 11 short
  sleeve, 7 long sleeve), ~56 ms/photo in Node on the Mac. Small, easy set: not tested on
  coats, skirts, shorts, boots, sandals, sweaters, or in a browser. Prompts: "a photo of
  a short sleeve t-shirt" etc., lowercased, padded to 64 tokens; image squashed to 224x224,
  scaled to -1..1. Non-clothes get some label anyway: two math pages scored <= 0.005, a
  blank 0.046, the lowest correct shirt 0.023, so a cutoff can't catch everything; always
  let the user correct it. **Next:** wire it into AddItemForm (Type + color suggestion).
- [x] Phase 5, whole-closet upload (user: no manual entry). `components/BulkUpload.tsx` in
  Wardrobe: many photos at once, one item each → `lib/classify.ts` (FashionSigLIP vision
  model in the browser via onnxruntime-web 1.31.1, pinned HF revision, Cache API) sets
  type; `lib/colorName.ts` sets color from the middle of the photo; `data/garments.ts`
  sets section, °F range and occasions; name = color + type. One "Add all" click.
  Phrase vectors are in data/garmentEmbeddings.json: a new/renamed garment kind needs a
  new vector. `predev`/`prebuild` copy the runtime to public/ort (gitignored).
  Headless Chrome: 24/24 types, 28 photos in 30 s. Color is weaker on muted colors
  (navy/mint/brown → grey). Low disk: `npm run build` NOT run with this yet. One photo with
  several garments is not supported. Tested on the same photos the cutoffs were chosen from.
- [x] Phase 5, step D: `components/MyPhoto.tsx`, `lib/cutout.ts` (MediaPipe pose: mask →
  transparent PNG, plus 8 joints), `lib/me.ts` (IndexedDB key "me"; browser only).
  **Keep @mediapipe/tasks-vision at 0.10.x (0.10.35): 1.x sends usage metrics to Google**
  and needs user consent. Image width must be a multiple of 4 or MediaPipe aborts.
  Dev overlay "1 Issue" is MediaPipe logging an INFO line through console.error; harmless.
  Wardrobe has the user's REAL clothes now: never reseed or bulk delete without asking.
  Backup: ~/outfit-recommender-backups/my-closet.sql (items only; photos are in the browser).
  **Next:** C clothing cutouts (color-based first), then E try-on. Layering rule still unwritten.
- [x] Phase 5, step C: clothing cutouts. `lib/removeBackground.ts` (Lab color flood fill from
  the edges + applyMask), `lib/clothingCutout.ts` (MediaPipe selfie_multiclass: skin >= 2% →
  use its clothes mask, else color), cached in IndexedDB under `cutout:<id>`, trimmed to the
  clothing. savePhoto/deletePhoto clear it. ItemPhoto shows it, or the photo + reason.
  The segmenter alone fails on flat-lay jeans/shoes; color alone fails on worn clothes.
  Known limits: shadows leave a pale rim; a worn top can bring a strip of the pants along;
  a math page still "cuts out". **Next:** step E, place cutouts on the MyPhoto figure.
  Closet seems to contain duplicates from a second upload; don't delete without asking.
- [x] Phase 5, step E: try-on. `components/TryOn.tsx` (SVG figure in Closet; drag, size, reset),
  `lib/fit.ts` (pure: measure cutout shape, place on joints; tests in fit.test.ts),
  `lib/wearable.ts` (cutout + shape; adjustments under `fit:<id>`, in shoulder-widths).
  Optional rows (sweatshirt, jacket) start at "none" = position 0, reusing the user's step().
  Draw order shoes, bottom, top, sweatshirt, jacket, then the head again so hoods go behind it.
  OutfitApp's meVersion tells the closet when the photo changes. Fit tuned on ONE public photo.
  **Next:** step F "Dress me", after the user writes the layering rule in recommendOutfit.ts.
- [x] Layering part 1: `layerChoices` + `fits` in recommendOutfit.ts, from the user's rule
  (70+ none; 55-69 sweatshirt or jacket; 40-54 jacket; <40 both; only the outermost has to
  fit the temperature). No layer fits → no layer. Assumed unless the user objects: layer
  color differs from bottom → +1; bottoms and shoes still have to fit. **Next (user writes):**
  use it in recommendOutfit's main loop; then Dress me.
- [x] Phase 5, step F: main loop uses layerChoices (user was shown the six blanks), layer
  color score, layers in OutfitCard, "Dress me" (OutfitApp owns `picks` by item id). 24 tests,
  eslint and tsc pass and the API was checked on the real closet.
  Headless Chrome: Dress me at 45/60/75/67°F, card, rows, figure, arrows, 30°F all pass.
  Test kit: ~/outfit-recommender-backups/test-kit. Check `df` and swap before browser tests
  (disk fell to 246 MB on Nov 30). `npm run build` still NOT run.
  Never tell the user to clear Chrome "site data": their photos live there.
- [x] Browser closet: `lib/closetStore.ts` (IndexedDB, keys `item:<id>` beside the photos; add
  and delete are one transaction with the photo). First load copies the old Postgres closet
  with the same ids, once; failures never count as an empty closet, and 404 (production)
  means start empty. `lib/validateClothing.ts` = the user's validation, moved. recommendOutfit
  runs in the browser. DB routes return 404 in production (`lib/localOnly.ts`); Postgres is
  now only a local learning API and an old backup, no longer updated by the app.
  Tested in headless Chrome (19 checks). Next: `npm run build` (needs disk + RAM; not yet
  run), update README, deploy. No closet export/backup exists yet.
