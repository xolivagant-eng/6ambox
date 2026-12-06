import type { BentoConfig, BreakfastConfig, Recipe, RecipeIngredient } from '@/types'
import { getFood } from '@/data/foods'
import { getBox, getLayout, isOverlay } from '@/data/boxes'
import { getBreakfastBase, SIZE_FACTOR } from '@/data/breakfast'
import { uid } from './id'
import type { SaveMealValues } from '@/components/recipes/SaveMealDialog'

const mergeIngredients = (items: { foodId: string; grams: number }[]): RecipeIngredient[] => {
  const map = new Map<string, number>()
  for (const i of items) map.set(i.foodId, (map.get(i.foodId) ?? 0) + i.grams)
  return [...map.entries()].map(([foodId, grams]) => ({ id: uid('ri'), foodId, name: getFood(foodId)?.name ?? foodId, amount: Math.round(grams), unit: 'g' }))
}

export function bentoToRecipe(cfg: BentoConfig, v: SaveMealValues, existing?: Recipe): Recipe {
  const box = getBox(cfg.boxId)
  const layout = getLayout(cfg.boxId, cfg.layoutId)
  const label = (id: string) => cfg.compartmentLabels?.[id] ?? layout.compartments.find((c) => c.id === id)?.label ?? id
  const steps: string[] = [`Get out the ${box.name.toLowerCase()} (${layout.name.toLowerCase()}).`]
  for (const c of layout.compartments) {
    const here = cfg.placements.filter((p) => p.compartmentId === c.id)
    const solids = here.filter((p) => !isOverlay(getFood(p.foodId)?.group ?? 'carb'))
    const tops = here.filter((p) => isOverlay(getFood(p.foodId)?.group ?? 'carb'))
    if (!solids.length && !tops.length) continue
    const parts = solids.map((p) => `${Math.round(p.grams)} g ${getFood(p.foodId)?.name.toLowerCase()}`)
    let s = `${label(c.id)}: ${parts.join(', ') || 'leave space'}`
    if (tops.length) s += `; finish with ${tops.map((p) => getFood(p.foodId)?.name.toLowerCase()).join(' and ')}`
    steps.push(s + '.')
  }
  steps.push('Let warm food cool completely before closing the lid; keep chilled until lunch.')
  const now = new Date().toISOString()
  const keepId = existing && !v.asNew
  return {
    id: keepId ? existing!.id : uid('r_'),
    name: v.name,
    description: `${box.name} · ${cfg.placements.length} components`,
    prepMin: 15,
    cookMin: 15,
    difficulty: 'Easy',
    servings: 1,
    ingredients: mergeIngredients(cfg.placements),
    steps,
    substitutions: existing?.substitutions ?? [],
    mealTypes: v.mealTypes,
    tags: ['bento', box.id],
    rating: v.rating,
    favorite: keepId ? existing!.favorite : false,
    origin: 'bento',
    bento: cfg,
    notes: v.notes,
    image: keepId ? existing!.image : undefined,
    createdAt: keepId ? existing!.createdAt : now,
    updatedAt: now,
  }
}

export function breakfastToRecipe(cfg: BreakfastConfig, v: SaveMealValues, existing?: Recipe): Recipe {
  const base = getBreakfastBase(cfg.baseId)
  const k = SIZE_FACTOR[cfg.size]
  const scaled = cfg.items.map((i) => ({ ...i, grams: i.grams * k }))
  const baseItems = scaled.filter((i) => i.role === 'base')
  const tops = scaled.filter((i) => i.role === 'topping')
  const name = (id: string) => getFood(id)?.name.toLowerCase()
  const steps = [
    `Prepare the base: ${baseItems.map((i) => `${Math.round(i.grams)} g ${name(i.foodId)}`).join(', ')}.`,
    ...(base.vessel === 'jar' ? ['Stir together in a jar and refrigerate overnight (at least 4 hours).'] : []),
    ...(base.vessel === 'glass' ? ['Blend until smooth; add a splash of water if too thick.'] : []),
    ...(tops.length ? [`Top with ${tops.map((i) => `${name(i.foodId)} (${Math.round(i.grams)} g)`).join(', ')}.`] : []),
    'Serve straight away, or pack in a breakfast box.',
  ]
  const now = new Date().toISOString()
  const keepId = existing && !v.asNew
  return {
    id: keepId ? existing!.id : uid('r_'),
    name: v.name,
    description: `${base.name} · size ${cfg.size}`,
    prepMin: base.prepMin,
    cookMin: base.vessel === 'plate' ? 8 : 0,
    difficulty: 'Easy',
    servings: 1,
    ingredients: mergeIngredients(scaled),
    steps,
    substitutions: existing?.substitutions ?? [],
    mealTypes: v.mealTypes,
    tags: ['breakfast', base.id],
    rating: v.rating,
    favorite: keepId ? existing!.favorite : false,
    origin: 'breakfast',
    breakfast: cfg,
    notes: v.notes,
    image: keepId ? existing!.image : undefined,
    createdAt: keepId ? existing!.createdAt : now,
    updatedAt: now,
  }
}
