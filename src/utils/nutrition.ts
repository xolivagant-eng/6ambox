import type { BentoPlacement, Nutrients, NutrientKey, NutrientTargets, Recipe } from '@/types'
import { getFood } from '@/data/foods'
import { ingredientGrams } from './units'

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, satFat: 0, transFat: 0, fiber: 0, sodium: 0, addedSugar: 0, cholesterol: 0 }

export const NUTRIENT_META: Record<NutrientKey, { label: string; unit: string; digits: number; kind: 'limit' | 'goal' | 'info' }> = {
  kcal: { label: 'Calories', unit: 'kcal', digits: 0, kind: 'info' },
  protein: { label: 'Protein', unit: 'g', digits: 1, kind: 'goal' },
  carbs: { label: 'Carbohydrates', unit: 'g', digits: 1, kind: 'info' },
  fat: { label: 'Total fat', unit: 'g', digits: 1, kind: 'info' },
  satFat: { label: 'Saturated fat', unit: 'g', digits: 1, kind: 'limit' },
  transFat: { label: 'Trans fat', unit: 'g', digits: 1, kind: 'limit' },
  fiber: { label: 'Dietary fiber', unit: 'g', digits: 1, kind: 'goal' },
  sodium: { label: 'Sodium', unit: 'mg', digits: 0, kind: 'info' },
  addedSugar: { label: 'Added sugar', unit: 'g', digits: 1, kind: 'limit' },
  cholesterol: { label: 'Cholesterol', unit: 'mg', digits: 0, kind: 'info' },
}

/** Result of adding up foods, tracking which optional nutrients were actually known for every food. */
export interface NutritionTotal {
  totals: Nutrients
  /** Optional nutrients that were missing for at least one food — UI shows them as "partial". */
  partial: Set<NutrientKey>
  /** Fraction of ingredients (by count) that had nutrition data. */
  coverage: number
  grams: number
}

export function sumFoods(items: { foodId?: string; grams?: number }[]): NutritionTotal {
  const totals: Nutrients = { ...ZERO }
  const partial = new Set<NutrientKey>()
  let known = 0
  let grams = 0
  for (const it of items) {
    const food = getFood(it.foodId)
    if (!food || !it.grams) continue
    known++
    grams += it.grams
    const f = it.grams / 100
    for (const key of Object.keys(ZERO) as NutrientKey[]) {
      const v = food.per100g[key]
      if (v === undefined) {
        partial.add(key)
        continue
      }
      totals[key] = (totals[key] ?? 0) + v * f
    }
  }
  return { totals, partial, coverage: items.length ? known / items.length : 1, grams }
}

export const placementsNutrition = (p: BentoPlacement[]) => sumFoods(p.map((x) => ({ foodId: x.foodId, grams: x.grams })))

/** Nutrition for ONE serving of a recipe. */
export function recipeNutrition(recipe: Recipe): NutritionTotal {
  const rows = recipe.ingredients.map((i) => ({ foodId: i.foodId, grams: ingredientGrams(i.amount, i.unit, i.foodId) }))
  const t = sumFoods(rows)
  const s = Math.max(1, recipe.servings)
  return { ...t, totals: scale(t.totals, 1 / s), grams: t.grams / s }
}

export function scale(n: Nutrients, k: number): Nutrients {
  const out = { ...n }
  for (const key of Object.keys(out) as NutrientKey[]) if (out[key] !== undefined) out[key] = (out[key] as number) * k
  return out
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  const out = { ...a }
  for (const key of Object.keys(ZERO) as NutrientKey[]) out[key] = (a[key] ?? 0) + (b[key] ?? 0)
  return out
}

export const fmtNutrient = (key: NutrientKey, v?: number) => {
  if (v === undefined || Number.isNaN(v)) return 'n/a'
  const m = NUTRIENT_META[key]
  return `${v.toLocaleString(undefined, { maximumFractionDigits: m.digits })} ${m.unit}`
}

// ── Reference targets ───────────────────────────────────────
/** FDA Daily Values for adults & children ≥4 (2,000 kcal reference diet). */
export const FDA_DV: NutrientTargets = {
  kcal: 2000, protein: 50, carbs: 275, fat: 78, satFat: 20, transFat: 2, fiber: 28, sodium: 2300, addedSugar: 50, waterMl: 2000,
}
/**
 * Heart-conscious starting point reflecting American Heart Association guidance for people
 * advised to lower LDL cholesterol: saturated fat ≈ 5–6 % of calories, minimal trans fat,
 * generous fibre. Always personalise with the family member's clinician.
 */
export const HEART_TARGETS = (kcal = 2000): NutrientTargets => ({
  kcal,
  protein: 50,
  carbs: Math.round((kcal * 0.5) / 4),
  fat: Math.round((kcal * 0.3) / 9),
  satFat: Math.round((kcal * 0.06) / 9),
  transFat: 0.5,
  fiber: 30,
  sodium: 2300,
  addedSugar: 25,
  waterMl: 2000,
})

export const TARGET_KEYS: NutrientKey[] = ['kcal', 'protein', 'carbs', 'fat', 'satFat', 'transFat', 'fiber', 'sodium', 'addedSugar']

/** % of a target, along with whether the nutrient is a limit (over is bad) or a goal (under is bad). */
export function targetStatus(key: NutrientKey, value: number, target: number) {
  const pct = target > 0 ? value / target : 0
  const kind = NUTRIENT_META[key].kind
  let tone: 'good' | 'warn' | 'over' | 'neutral' = 'neutral'
  if (kind === 'limit') tone = pct > 1 ? 'over' : pct > 0.8 ? 'warn' : 'good'
  else if (kind === 'goal') tone = pct >= 0.9 ? 'good' : pct >= 0.5 ? 'warn' : 'neutral'
  else if (key === 'sodium') tone = pct > 1 ? 'over' : 'neutral'
  else tone = pct > 1.15 ? 'warn' : 'neutral'
  return { pct, tone, kind }
}

/** Simple balance score (0–100) for a meal: protein, fibre, veg/fruit, sat-fat and sodium. */
export function balanceScore(n: Nutrients): number {
  if (n.kcal <= 0) return 0
  let s = 50
  const protPct = (n.protein * 4) / n.kcal
  s += protPct >= 0.15 && protPct <= 0.35 ? 15 : protPct > 0.1 ? 6 : -5
  s += Math.min(15, n.fiber * 2)
  const satPct = (n.satFat * 9) / n.kcal
  s += satPct <= 0.07 ? 10 : satPct <= 0.1 ? 3 : -10
  s += n.sodium <= 700 ? 10 : n.sodium <= 1000 ? 0 : -10
  return Math.max(0, Math.min(100, Math.round(s)))
}
