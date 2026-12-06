import type { InventoryItem, InventoryCategory, Recipe, RecipeIngredient, ShoppingItem, Unit, PlanEntry } from '@/types'
import { getFood } from '@/data/foods'
import { toGrams, fromGrams, stockIdFor, stockRatioFor } from './units'
import { daysUntil, today } from './date'
import { recipeNutrition, balanceScore } from './nutrition'
import { uid } from './id'

export const normName = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(es|s)$/, '')

const isUsable = (i: InventoryItem) => i.quantity > 0 && (daysUntil(i.expirationDate) ?? 1) >= 0

/** Inventory rows that satisfy an ingredient (by reference food first, then by name). */
export function stockFor(inventory: InventoryItem[], foodId?: string, name?: string): InventoryItem[] {
  const sid = foodId ? stockIdFor(foodId) : undefined
  return inventory.filter((it) => {
    if (sid && it.foodId) return stockIdFor(it.foodId) === sid
    if (name) {
      const a = normName(it.name)
      const b = normName(name)
      return a.length > 2 && b.length > 2 && (a === b || a.includes(b) || b.includes(a))
    }
    return false
  })
}

export type Availability = 'have' | 'partial' | 'missing' | 'unknown'

export interface IngredientCheck {
  ingredient: RecipeIngredient
  status: Availability
  needGrams?: number
  haveGrams?: number
  items: InventoryItem[]
  soonestDays?: number
}

/** Total usable grams for a list of stock rows. undefined = present but not measurable in grams. */
export function stockGrams(items: InventoryItem[]): number | undefined {
  let total = 0
  let measurable = false
  for (const it of items.filter(isUsable)) {
    const g = toGrams(it.quantity, it.unit, getFood(it.foodId))
    if (g !== undefined) {
      total += g
      measurable = true
    }
  }
  return measurable ? total : items.some(isUsable) ? undefined : 0
}

export function checkNeed(inventory: InventoryItem[], foodId: string | undefined, name: string, needGramsRaw?: number, optional = false): Omit<IngredientCheck, 'ingredient'> {
  const items = stockFor(inventory, foodId, name)
  const usable = items.filter(isUsable)
  const needGrams = needGramsRaw !== undefined && foodId ? needGramsRaw * stockRatioFor(foodId) : needGramsRaw
  const haveGrams = stockGrams(items)
  const soonestDays = usable.map((i) => daysUntil(i.expirationDate)).filter((d): d is number => d !== undefined).sort((a, b) => a - b)[0]
  let status: Availability
  if (!usable.length) status = optional ? 'unknown' : 'missing'
  else if (haveGrams === undefined || needGrams === undefined) status = 'have'
  else status = haveGrams + 0.5 >= needGrams ? 'have' : 'partial'
  return { status, needGrams, haveGrams, items: usable, soonestDays }
}

export function checkIngredient(inventory: InventoryItem[], ing: RecipeIngredient, factor = 1): IngredientCheck {
  const grams = toGrams(ing.amount * factor, ing.unit, getFood(ing.foodId))
  return { ingredient: ing, ...checkNeed(inventory, ing.foodId, ing.name, grams, ing.optional) }
}

export interface RecipeMatch {
  recipe: Recipe
  checks: IngredientCheck[]
  required: number
  have: number
  missing: IngredientCheck[]
  expiring: { name: string; days: number }[]
  coverage: number
  balance: number
  score: number
  reasons: string[]
}

/**
 * Recommendation ranking:
 *  1. uses ingredients close to expiry      (up to 40 pts)
 *  2. share of required ingredients in stock (up to 35 pts)
 *  3. few extra purchases needed            (up to 15 pts)
 *  4. nutritional balance                   (up to 10 pts)
 */
export function analyzeRecipe(recipe: Recipe, inventory: InventoryItem[]): RecipeMatch {
  const checks = recipe.ingredients.map((i) => checkIngredient(inventory, i))
  const req = checks.filter((c) => !c.ingredient.optional)
  const have = req.filter((c) => c.status === 'have').length
  const partial = req.filter((c) => c.status === 'partial').length
  const missing = req.filter((c) => c.status === 'missing' || c.status === 'partial')
  const coverage = req.length ? (have + partial * 0.5) / req.length : 1
  const expiring = checks
    .filter((c) => c.status !== 'missing' && c.soonestDays !== undefined && c.soonestDays <= 4)
    .map((c) => ({ name: c.ingredient.name, days: c.soonestDays! }))
    .sort((a, b) => a.days - b.days)
  const expiryPts = Math.min(40, expiring.reduce((s, e) => s + (e.days <= 1 ? 20 : e.days <= 2 ? 15 : 10), 0))
  const missingPts = Math.max(0, 15 - missing.length * 5)
  const balance = balanceScore(recipeNutrition(recipe).totals)
  const score = Math.round(expiryPts + coverage * 35 + missingPts + balance / 10)
  const reasons: string[] = []
  if (expiring.length) reasons.push(`Uses ${expiring.slice(0, 2).map((e) => `${e.name.toLowerCase()} (${e.days <= 0 ? 'today' : `${e.days}d left`})`).join(' & ')}`)
  if (!missing.length) reasons.push('Everything is in your kitchen')
  else if (missing.length <= 2) reasons.push(`Only ${missing.length} item${missing.length > 1 ? 's' : ''} to buy`)
  if (balance >= 75) reasons.push('Well-balanced plate')
  return { recipe, checks, required: req.length, have, missing, expiring, coverage, balance, score, reasons }
}

// ── Deduction ───────────────────────────────────────────────
export interface DeductionLine {
  name: string
  itemId?: string
  deducted?: number
  unit?: Unit
  shortGrams?: number
  note?: string
}

/** Removes grams of each food from inventory, consuming the soonest-expiring stock first. */
export function deductFoods(
  inventory: InventoryItem[],
  needs: { foodId?: string; name: string; grams?: number; amount?: number; unit?: Unit }[],
): { inventory: InventoryItem[]; log: DeductionLine[] } {
  const inv = inventory.map((i) => ({ ...i }))
  const log: DeductionLine[] = []
  for (const need of needs) {
    const matches = stockFor(inv, need.foodId, need.name)
      .filter((i) => i.quantity > 0)
      .sort((a, b) => (daysUntil(a.expirationDate) ?? 999) - (daysUntil(b.expirationDate) ?? 999))
    if (!matches.length) {
      log.push({ name: need.name, note: 'not in inventory' })
      continue
    }
    let remaining = need.grams !== undefined && need.foodId ? need.grams * stockRatioFor(need.foodId) : need.grams
    for (const it of matches) {
      const food = getFood(it.foodId) ?? getFood(need.foodId)
      if (remaining === undefined) {
        // Not measurable: subtract the raw amount if units match, else one unit.
        const amt = need.unit === it.unit && need.amount !== undefined ? need.amount : 1
        const d = Math.min(it.quantity, amt)
        it.quantity = round(it.quantity - d)
        it.updatedAt = new Date().toISOString()
        log.push({ name: it.name, itemId: it.id, deducted: d, unit: it.unit })
        break
      }
      const inUnit = fromGrams(remaining, it.unit, food)
      if (inUnit === undefined) {
        const d = Math.min(it.quantity, 1)
        it.quantity = round(it.quantity - d)
        log.push({ name: it.name, itemId: it.id, deducted: d, unit: it.unit })
        remaining = 0
        break
      }
      const d = Math.min(it.quantity, inUnit)
      it.quantity = round(it.quantity - d)
      it.updatedAt = new Date().toISOString()
      log.push({ name: it.name, itemId: it.id, deducted: round(d), unit: it.unit })
      remaining -= toGrams(d, it.unit, food) ?? 0
      if (remaining <= 0.5) break
    }
    if (remaining !== undefined && remaining > 0.5) log.push({ name: need.name, shortGrams: Math.round(remaining), note: 'not enough in stock' })
  }
  return { inventory: inv, log }
}

const round = (n: number) => Math.max(0, Math.round(n * 100) / 100)

export const recipeNeeds = (recipe: Recipe, factor = 1) =>
  recipe.ingredients
    .filter((i) => !i.optional)
    .map((i) => ({ foodId: i.foodId, name: i.name, amount: i.amount * factor, unit: i.unit, grams: toGrams(i.amount * factor, i.unit, getFood(i.foodId)) }))

// ── Requirements & shopping ─────────────────────────────────
export interface Requirement {
  key: string
  name: string
  foodId?: string
  needGrams?: number
  needAmount: number
  unit: Unit
  haveGrams?: number
  shortGrams?: number
  status: Availability
  category: InventoryCategory
  recipes: string[]
}

export function requirementsFor(entries: PlanEntry[], recipes: Recipe[], inventory: InventoryItem[]): Requirement[] {
  const map = new Map<string, Requirement>()
  for (const e of entries) {
    const r = recipes.find((x) => x.id === e.recipeId)
    if (!r) continue
    const factor = e.servings / Math.max(1, r.servings)
    for (const ing of r.ingredients) {
      if (ing.optional) continue
      const sid = ing.foodId ? stockIdFor(ing.foodId) : undefined
      const key = sid ?? normName(ing.name)
      const grams = toGrams(ing.amount * factor, ing.unit, getFood(ing.foodId))
      const gramsStock = grams !== undefined && ing.foodId ? grams * stockRatioFor(ing.foodId) : grams
      const prev = map.get(key)
      if (prev) {
        prev.needAmount += ing.amount * factor
        prev.needGrams = prev.needGrams !== undefined && gramsStock !== undefined ? prev.needGrams + gramsStock : prev.needGrams ?? gramsStock
        if (!prev.recipes.includes(r.name)) prev.recipes.push(r.name)
      } else {
        const stockFood = getFood(sid)
        map.set(key, {
          key,
          name: stockFood?.name ?? ing.name,
          foodId: sid,
          needGrams: gramsStock,
          needAmount: ing.amount * factor,
          unit: ing.unit,
          status: 'missing',
          category: stockFood?.inventoryCategory ?? getFood(ing.foodId)?.inventoryCategory ?? 'Pantry Essentials',
          recipes: [r.name],
        })
      }
    }
  }
  for (const req of map.values()) {
    const items = stockFor(inventory, req.foodId, req.name)
    const have = stockGrams(items)
    req.haveGrams = have
    if (!items.some(isUsable)) req.status = 'missing'
    else if (have === undefined || req.needGrams === undefined) req.status = 'have'
    else if (have + 0.5 >= req.needGrams) req.status = 'have'
    else {
      req.status = 'partial'
      req.shortGrams = req.needGrams - have
    }
  }
  return [...map.values()].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
}

/** Turns unmet requirements into shopping list rows, merging with what is already on the list. */
export function toShoppingItems(reqs: { name: string; foodId?: string; grams?: number; amount?: number; unit?: Unit; category: InventoryCategory }[], source: ShoppingItem['source']): ShoppingItem[] {
  return reqs.map((r) => {
    const g = r.grams
    const useGrams = g !== undefined
    return {
      id: uid('s_'),
      name: r.name,
      foodId: r.foodId,
      quantity: useGrams ? Math.max(1, Math.ceil(g! / 10) * 10) : Math.max(1, Math.ceil(r.amount ?? 1)),
      unit: useGrams ? 'g' : r.unit ?? 'pcs',
      category: r.category,
      purchased: false,
      source,
      addedAt: new Date().toISOString(),
    }
  })
}

export function mergeShopping(list: ShoppingItem[], add: ShoppingItem[]): { list: ShoppingItem[]; added: number; merged: number } {
  const out = list.map((i) => ({ ...i }))
  let added = 0
  let merged = 0
  for (const a of add) {
    const ex = out.find((i) => !i.purchased && ((a.foodId && i.foodId === a.foodId) || normName(i.name) === normName(a.name)) && i.unit === a.unit)
    if (ex) {
      ex.quantity = Math.max(ex.quantity, a.quantity)
      merged++
    } else {
      out.unshift(a)
      added++
    }
  }
  return { list: out, added, merged }
}

export const expiringSoon = (inventory: InventoryItem[], within = 3) =>
  inventory
    .filter((i) => i.quantity > 0 && i.expirationDate && (daysUntil(i.expirationDate) ?? 99) <= within)
    .sort((a, b) => (a.expirationDate ?? '').localeCompare(b.expirationDate ?? ''))

export const isLowStock = (i: InventoryItem) => i.lowStockAt !== undefined && i.quantity <= i.lowStockAt

export const todayISO = today
