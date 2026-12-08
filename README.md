# 6AMBOX — Your Everyday Food Studio

A warm, editorial kitchen companion. You can build Japanese-style bento boxes and breakfasts, track your refrigerator, log groceries, find what to cook from what you already have, plan the week, and follow nutrition for each family member.

Everything runs in the browser with **no API keys**. Data is saved in `localStorage`, and a Supabase backend is prepared for later.

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build
npm run typecheck
```

## Sections

| № | Page | Highlights |
|---|------|-----------|
| 01 | **Home** | Today's meals, use-soon ingredients, fridge overview, latest receipt, recommendations, week strip, weekly nutrition |
| 02 | **Bento Studio** | An editorial food-composition stage: a turning wooden board of photographed dishes on the left (carbs → protein → vegetables → fruit → extras), the grey three-well tray in the middle seen from slightly above, and a **NUTRITION** sheet on the right (kcal, protein, carbs, fat, fiber, plus more nutrients and fridge availability). Picking a dish flies it into its well; picking again adds a portion. Each portion can be resized in grams, rotated, resized, nudged, layered, moved to another well, swapped or taken out. Other trays (classic, glass, custom) are in the Tray menu. Save, edit, reset, "pack & deduct stock" |
| 03 | **Breakfast Builder** | A menu-card editor for 10 bases (overnight oats → breakfast sandwich), S/M/L sizes, extras, nutrition label |
| 04 | **My Refrigerator** | 9 categories, full CRUD, photo upload, adjust and "mark used", expiry alerts, low-stock flags, search/filter, grid or shelf view |
| 05 | **Grocery Journal** | Shopping list → check out → stock the fridge, purchase log with receipt-image upload (stored for future AI extraction), weekly and monthly spending charts |
| 06 | **What Can I Cook?** | Ranked by expiring items → ingredients on hand → fewest purchases → nutritional balance. Shows required/available/missing ingredients, substitutions, steps and nutrition. Cook to deduct stock, rate, favourite, create and edit recipes |
| 07 | **Weekly Planner** | 7 × (breakfast/lunch/dinner/snacks), drag-and-drop, day view, ingredient requirements against stock, auto shopping list, saved plans, previous weeks |
| 08 | **Family Nutrition** | Per-member targets (kcal, protein, carbs, fat, sat fat, trans fat, fibre, sodium, added sugar), meal logging, hydration, 7-day trend. Heart-conscious panel for high cholesterol; blood-pressure log for low BP |
| 09 | **Food Archive** | Editorial masonry gallery of cooked meals, photo uploads, ratings, notes |

## Architecture

```
src/
  components/  ui · navigation · food (procedural SVG food art) · bento · breakfast · recipes · inventory · nutrition
  pages/       one lazy-loaded page per section
  store/       AppStore (React context, debounced persistence, all actions)
  lib/storage/ StorageAdapter → LocalStorageAdapter (active) · SupabaseAdapter (stub)
  data/        foods (nutrition library) · boxes · breakfast · recipes · seed
  hooks/       useRoute (hash router) · useBentoBuilder
  utils/       nutrition · matching (stock / recipe ranking / deduction) · units · dates
supabase/schema.sql   future tables + RLS + storage bucket
public/assets/        food asset library (raw / cooked / meals), tray notes
scripts/food-assets/  asset pipeline: sources.json → build.py → src/data/food-assets.json
```

Stack: React 19, Vite, TypeScript, Tailwind CSS v4, Framer Motion, Lucide, Recharts, and `@supabase/supabase-js` (lazy-loaded, not used yet).

**Images:** food comes from one shared asset library (see below). Foods without a photo yet fall back to procedural SVG illustrations, so nothing breaks offline. You can still upload your own photos for fridge items, recipes and archive entries. They are compressed and stored locally.

## Food asset library & bento composition

One manifest, `src/data/food-assets.json` (typed and indexed in `src/data/foodAssets.ts`), holds every food image in the app. Each entry records its id, name, category, type, path, size, transparency, source page, author, license, attribution text and the modifications made. It links to the food catalog by `foodIds` and to library recipes by `recipeIds`. **Nutrition is never stored with images**: it always comes from `src/data/foods.ts`.

| Type | Used in | Folder |
|------|---------|--------|
| `cooked` transparent cut-outs of cooked or prepared portions | Bento Studio, Breakfast Builder, pickers, plated recipe covers | `public/assets/food/cooked/<category>/` |
| `raw` ingredient photos | My Refrigerator, Grocery Journal, inventory form, use-soon lists | `public/assets/food/raw/<category>/` |
| `meal` editorial photographs of finished dishes | Recipe cards, Food Archive | `public/assets/food/meals/<category>/` |

Raw photos are never used to stand in for cooked food. Where a raw item is sold ready to eat (fruit, for example), the fridge may show the prepared cutout.

**Pipeline** (`scripts/food-assets/`):
- `sources.json` is the curated list of source files, crops and arrangement hints.
- `build.py` fetches license metadata from the Wikimedia Commons API, downloads each image and crops it. It then either removes the background with `rembg` (isnet-general-use), with edge cleaning so no white halo remains, keeps a levelled food-surface crop for *fill* mounds, or masks a crop to a natural oval edge. Finally it trims and resizes the image, saves a WebP and rewrites the manifest.
- `validate.py` checks files, transparency, licenses, attribution and catalog links.

```bash
pip install "rembg[cpu]" pillow numpy
python3 scripts/food-assets/build.py            # rebuild everything
python3 scripts/food-assets/build.py kiwi-half  # rebuild one asset
python3 scripts/food-assets/validate.py
```

Only CC0, public-domain, CC BY and CC BY-SA files are accepted. Credits for every photograph are listed in the app under **Image credits** in the footer. CC BY-SA cutouts are adaptations shared under the same license.

**Tray geometry** lives in `src/data/boxes.ts`. Each compartment is a rounded rectangle or ellipse measured in tray units (width = 1000), and `trayGeometry()` turns these into SVG paths. The *Everyday Meal-prep Tray* and *Glass Lunchbox* layouts were measured from top-down photos of the empty trays. To add a tray, add data only; the renderer doesn't change.

**Composition** (`src/components/bento/BentoBox.tsx` + `src/components/food/FoodComposition.tsx`) renders one SVG in layers:
1. Tray base.
2. Compartment floors.
3. Food, clipped to each compartment's own path.
4. Wall shading cast onto the food.
5. Rim and dividers, drawn above the food.
6. Highlights.

`arrangePieces()` lays out food with seeded variation, overlap and back-to-front ordering. Each asset chooses its mode:
- **fill**: one organic mound cut from a photo of the food surface (rice, noodles, yoghurt, edamame, simmered beef). It has volume shading, edge darkening and a contact shadow, and other food sits on top of carb mounds.
- **pieces · row**: a fanned line (gyoza, tamagoyaki, sliced bread).
- **pieces · pile**: a natural spiral cluster with larger pieces in the middle (broccoli, berries, shrimp, tomatoes).
- **pieces · scatter**: an even, loose spread.

The number of pieces follows the grams in the box, and every piece casts a two-layer contact shadow.

Each placement can be fine-tuned in Bento Studio (re-arrange, rotation, piece size, nudge, layer order). Those settings are saved with the meal. Only foods with a photograph are offered on the ingredient board.

### Enabling Supabase later
1. Run `supabase/schema.sql` in your project.
2. Copy `.env.example` → `.env` and set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
3. Return `SupabaseAdapter` from `createStorage()` in `src/lib/storage/index.ts`.

## Nutrition data and disclaimer

- New foods are looked up in the official USDA bulk datasets (SR Legacy 2018-04 and FNDDS 2024-10), and the FDC id is quoted in each source line. Composites are labelled as estimates: gyoza (potsticker + frying oil), udon (somen as the wheat-noodle proxy), tamagoyaki (oil omelet) and tsukemono (Japanese-style pickled cabbage).

- Values are per 100 g and come from **USDA FoodData Central** (SR Legacy / Foundation descriptions are noted on each food). Composite dishes, such as teriyaki chicken or pancakes, are labelled as estimates built from their components.
- Where USDA has no value (often added sugar and trans fat), the app shows **"n/a"** and marks totals as partial. It never invents numbers.
- All figures are **estimates**. 6AMBOX does not diagnose or treat anything. The cholesterol and blood-pressure tools are for tracking only. The app never recommends a high-sodium diet. Members' needs differ, so confirm targets with a doctor or dietitian.

## Data

Everything is stored in `localStorage` under `6ambox:data`. **Settings** lets you export or import JSON, restore the sample kitchen, or start empty.
