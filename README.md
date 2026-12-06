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
| 02 | **Bento Studio** | A 6-step builder (box → carbs → protein → vegetables → fruits & sides → sauces & toppings). Four boxes, each with its own compartment layouts. Live preview that fills as quantities change. Drag food between wells, swap, rename wells, set targets. The receipt shows full nutrition and fridge availability. Save, edit, reset, "pack & deduct stock" |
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
public/references/    put design reference photos here
```

Stack: React 19, Vite, TypeScript, Tailwind CSS v4, Framer Motion, Lucide, Recharts, and `@supabase/supabase-js` (lazy-loaded, not used yet).

**Images:** the food visuals are procedural SVG illustrations, so the app ships with no stock photos and needs no network. You can upload real photos for fridge items, recipes and archive entries. They are compressed and stored locally.

### Enabling Supabase later
1. Run `supabase/schema.sql` in your project.
2. Copy `.env.example` → `.env` and set `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
3. Return `SupabaseAdapter` from `createStorage()` in `src/lib/storage/index.ts`.

## Nutrition data and disclaimer

- Values are per 100 g and come from **USDA FoodData Central** (SR Legacy / Foundation descriptions are noted on each food). Composite dishes, such as teriyaki chicken or pancakes, are labelled as estimates built from their components.
- Where USDA has no value (often added sugar and trans fat), the app shows **"n/a"** and marks totals as partial. It never invents numbers.
- All figures are **estimates**. 6AMBOX does not diagnose or treat anything. The cholesterol and blood-pressure tools are for tracking only. The app never recommends a high-sodium diet. Members' needs differ, so confirm targets with a doctor or dietitian.

## Data

Everything is stored in `localStorage` under `6ambox:data`. **Settings** lets you export or import JSON, restore the sample kitchen, or start empty.
