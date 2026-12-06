import type { Food, Unit } from '@/types'
import { getFood } from '@/data/foods'

export const UNITS: Unit[] = ['g', 'kg', 'ml', 'l', 'pcs', 'slice', 'pack', 'tbsp', 'tsp', 'cup']

/** Typical pack sizes in grams when an inventory item is counted in packs. */
const PACK_GRAMS = 300
const VOLUME_ML: Partial<Record<Unit, number>> = { ml: 1, l: 1000, tbsp: 15, tsp: 5, cup: 240 }

/**
 * Some prepared foods are stocked as their raw ingredient:
 * cooked oatmeal comes from rolled oats, teriyaki chicken from chicken, etc.
 * ratio = grams of stock needed per gram of prepared food.
 */
export const STOCK_ALIAS: Record<string, { stockId: string; ratio: number }> = {
  oatmeal: { stockId: 'oats-rolled', ratio: 0.2 },
  'egg-scrambled': { stockId: 'egg', ratio: 1 },
  'chicken-teriyaki': { stockId: 'chicken-grilled', ratio: 0.85 },
  'cucumber-salad': { stockId: 'cucumber-salad', ratio: 0.9 },
  // cooked dishes made from fridge staples
  'chicken-katsu': { stockId: 'chicken-grilled', ratio: 0.85 },
  tamagoyaki: { stockId: 'egg', ratio: 0.9 },
}

export const stockIdFor = (foodId: string) => STOCK_ALIAS[foodId]?.stockId ?? foodId
export const stockRatioFor = (foodId: string) => STOCK_ALIAS[foodId]?.ratio ?? 1

/** Convert an amount to grams. Volumes assume a density of 1 g/ml (labelled as an estimate in the UI). */
export function toGrams(amount: number, unit: Unit, food?: Food): number | undefined {
  switch (unit) {
    case 'g':
      return amount
    case 'kg':
      return amount * 1000
    case 'ml':
    case 'l':
    case 'tbsp':
    case 'tsp':
    case 'cup':
      return amount * (VOLUME_ML[unit] ?? 1)
    case 'pcs':
    case 'slice':
      return food?.gramsPerPiece ? amount * food.gramsPerPiece : undefined
    case 'pack':
      return amount * PACK_GRAMS
  }
}

export function fromGrams(grams: number, unit: Unit, food?: Food): number | undefined {
  const one = toGrams(1, unit, food)
  return one ? grams / one : undefined
}

export const ingredientGrams = (amount: number, unit: Unit, foodId?: string) => toGrams(amount, unit, getFood(foodId))

export const prettyQty = (q: number) => (q >= 10 ? Math.round(q).toString() : (Math.round(q * 10) / 10).toString())
export const fmtQty = (q: number, unit: Unit) => `${prettyQty(q)} ${unit}`

export const gramsLabel = (grams: number, food?: Food) => {
  if (food?.gramsPerPiece && food.pieceName) {
    const pcs = grams / food.gramsPerPiece
    if (Math.abs(pcs - Math.round(pcs * 2) / 2) < 0.01 && pcs <= 12) {
      const v = Math.round(pcs * 2) / 2
      return `${v} ${food.pieceName}${v === 1 ? '' : 's'} · ${Math.round(grams)} g`
    }
  }
  return `${Math.round(grams)} g`
}
