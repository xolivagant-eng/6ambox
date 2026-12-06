/**
 * 6AMBOX food asset library — the single manifest for every food image in the app.
 *
 * The data lives in `food-assets.json`, written by `scripts/food-assets/build.py`
 * (which downloads, cuts out and optimises each source image and records its licence).
 * Nutrition is never stored here: assets link to the food catalogue (`data/foods.ts`)
 * through `foodIds`, and meal photographs link to recipes through `recipeIds`.
 *
 * Asset types
 *  - raw     ingredient as bought (fridge, grocery journal, inventory form)
 *  - cooked  transparent cut-out of a cooked portion (bento + breakfast composition, pickers)
 *  - meal    editorial photograph of a finished dish (recipe cards, archive)
 */
import manifest from './food-assets.json'

export type FoodAssetType = 'raw' | 'cooked' | 'meal'

export interface AssetSource {
  /** e.g. "Wikimedia Commons" or "Original (6AMBOX)". */
  site: string
  title: string
  url: string
  author: string
  license: string
  licenseUrl?: string
  /** Ready-to-display credit line. Empty when the licence needs none (CC0 / public domain). */
  attribution: string
  /** What was done to the original (cut-out, crop, resize…), required for CC BY-SA adaptations. */
  modifications?: string
}

/** How a cooked cut-out is arranged inside a compartment. */
export interface AssetArrangement {
  /**
   * "fill": a photo of the food surface shaped into one mound (rice, noodles, yoghurt).
   * "pieces": separate cut-outs (cubes, florets, slices, dumplings).
   * "bed": overlapping copies of a texture cut-out (legacy).
   */
  mode: 'fill' | 'pieces' | 'bed'
  /** How pieces are grouped: a fanned row, a natural pile, or a loose scatter. */
  layout?: 'row' | 'pile' | 'scatter'
  /** Grams represented by one copy of the cut-out (pieces mode). */
  pieceGrams?: number
  maxPieces?: number
  /** Size multiplier relative to the computed piece size. */
  scale?: number
  /** Maximum random rotation, degrees (180 = any angle). */
  rotate?: number
  /** Fill mode: zoom of the surface photo over the mound (1 = just covers it; larger = bigger grains). */
  tile?: number
}

export interface FoodAsset {
  id: string
  name: string
  type: FoodAssetType
  /** Catalogue category, e.g. proteins / vegetables / fruits / carbohydrates / sides / breakfast / lunch / bento. */
  category: string
  /** Foods in `data/foods.ts` this image represents. */
  foodIds: string[]
  /** Library recipes this meal photograph represents. */
  recipeIds?: string[]
  /** Public path, e.g. /assets/food/cooked/proteins/salmon.webp */
  path: string
  width: number
  height: number
  format: 'webp' | 'png' | 'jpg'
  transparent: boolean
  /** Median colour of the food pixels (soft underlay for beds). */
  tone?: string
  status: 'final' | 'placeholder'
  arrange?: AssetArrangement
  source: AssetSource
}

export const FOOD_ASSETS: FoodAsset[] = (manifest as { assets: FoodAsset[] }).assets

const byFood = new Map<string, FoodAsset>()
const byRecipe = new Map<string, FoodAsset>()
for (const a of FOOD_ASSETS) {
  if (a.status !== 'final') continue
  for (const f of a.foodIds) if (!byFood.has(`${a.type}:${f}`)) byFood.set(`${a.type}:${f}`, a)
  for (const r of a.recipeIds ?? []) if (!byRecipe.has(r)) byRecipe.set(r, a)
}

/**
 * The image for a food in a given context. Raw photos are never used to stand in for cooked food,
 * but a cooked cut-out may stand in for a raw item that is sold ready-to-eat (e.g. kimchi) when
 * `allowCooked` is set.
 */
export function getFoodAsset(foodId: string | undefined, type: 'raw' | 'cooked', allowCooked = false): FoodAsset | undefined {
  if (!foodId) return undefined
  return byFood.get(`${type}:${foodId}`) ?? (type === 'raw' && allowCooked ? byFood.get(`cooked:${foodId}`) : undefined)
}

export const getMealAsset = (recipeId: string | undefined) => (recipeId ? byRecipe.get(recipeId) : undefined)

/** Assets that need an on-screen credit (CC BY / BY-SA). */
export const CREDITED_ASSETS = FOOD_ASSETS.filter((a) => a.source.attribution)
