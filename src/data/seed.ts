import type { AppData, GroceryPurchase, InventoryItem, PlanEntry, Recipe, ShoppingItem, Unit, StorageLocation, FamilyMember, ArchiveEntry, IntakeLog, BPLog } from '@/types'
import { LIBRARY_RECIPES } from './recipes'
import { getFood } from './foods'
import { addDays, today, weekStartOf } from '@/utils/date'
import { uid } from '@/utils/id'
import { FDA_DV, HEART_TARGETS, recipeNutrition } from '@/utils/nutrition'

export const DATA_VERSION = 1

function inv(foodId: string, quantity: number, unit: Unit, boughtAgo: number, expiresIn: number | undefined, location: StorageLocation, price: number, lowStockAt?: number, notes?: string, name?: string): InventoryItem {
  const f = getFood(foodId)!
  const t = today()
  return {
    id: uid('i_'),
    name: name ?? f.name,
    foodId,
    category: f.inventoryCategory,
    quantity,
    unit,
    purchaseDate: addDays(t, -boughtAgo),
    expirationDate: expiresIn === undefined ? undefined : addDays(t, expiresIn),
    location,
    price,
    lowStockAt,
    notes,
    updatedAt: new Date().toISOString(),
  }
}

export function buildSeed(): AppData {
  const t = today()
  const inventory: InventoryItem[] = [
    inv('spinach', 180, 'g', 4, 1, 'Fridge', 2.49, 50, 'Use for sesame greens'),
    inv('salmon', 300, 'g', 1, 2, 'Fridge', 11.9, undefined, 'Two fillets'),
    inv('broccoli', 350, 'g', 3, 3, 'Fridge', 2.2, 100),
    inv('egg', 7, 'pcs', 5, 16, 'Fridge door', 3.6, 4, undefined, 'Eggs'),
    inv('greek-yoghurt', 450, 'g', 2, 9, 'Fridge', 4.3, 150),
    inv('tofu', 400, 'g', 2, 6, 'Fridge', 2.1),
    inv('chicken-grilled', 500, 'g', 1, 2, 'Fridge', 7.8, undefined, 'Boneless thighs & breast', 'Chicken (thigh & breast)'),
    inv('bok-choy', 300, 'g', 2, 4, 'Fridge', 2.0),
    inv('carrot', 500, 'g', 6, 18, 'Fridge', 1.2, 150),
    inv('cucumber-salad', 2, 'pcs', 3, 5, 'Fridge', 1.5, undefined, undefined, 'Cucumber'),
    inv('milk', 1, 'l', 3, 5, 'Fridge door', 1.6, 0.3),
    inv('kiwi', 4, 'pcs', 4, 7, 'Counter', 2.8),
    inv('orange', 5, 'pcs', 6, 14, 'Counter', 3.2),
    inv('apple', 3, 'pcs', 6, 20, 'Fridge', 2.4),
    inv('berries', 125, 'g', 2, 2, 'Fridge', 3.99, undefined, 'Blueberries'),
    inv('banana', 3, 'pcs', 3, 3, 'Counter', 1.1),
    inv('avocado', 2, 'pcs', 2, 3, 'Counter', 2.6),
    inv('tomato', 4, 'pcs', 3, 6, 'Counter', 2.2),
    inv('rice-white', 2, 'kg', 30, 300, 'Pantry', 6.5, 0.5, 'Japanese short-grain', 'Japanese rice'),
    inv('rice-brown', 900, 'g', 30, 200, 'Pantry', 3.9, 300),
    inv('soba', 540, 'g', 20, 240, 'Pantry', 3.5, undefined, 'Dry weight ~ 2.4× when cooked', 'Soba noodles'),
    inv('oats-rolled', 600, 'g', 15, 150, 'Pantry', 2.9, 200),
    inv('bread-ww', 8, 'slice', 2, 4, 'Counter', 3.2, 4),
    inv('sourdough', 6, 'slice', 1, 3, 'Counter', 5.5),
    inv('edamame', 500, 'g', 10, 120, 'Freezer', 2.9),
    inv('mixed-veg', 750, 'g', 10, 150, 'Freezer', 2.6),
    inv('sauce-teriyaki', 250, 'ml', 40, 180, 'Fridge door', 3.4, 60),
    inv('sauce-sesame', 120, 'ml', 30, 60, 'Fridge door', 3.9, 40),
    inv('soy-sauce', 400, 'ml', 60, 300, 'Pantry', 2.9),
    inv('sesame-seeds', 80, 'g', 40, 160, 'Pantry', 2.1, 20),
    inv('olive-oil', 600, 'ml', 50, 300, 'Pantry', 8.9, 150),
    inv('garlic', 9, 'pcs', 10, 25, 'Pantry', 0.9, 3, undefined, 'Garlic (cloves)'),
    inv('ginger', 60, 'g', 10, 18, 'Fridge', 0.8),
    inv('nuts', 180, 'g', 14, 90, 'Pantry', 6.4, 50),
    inv('chia', 150, 'g', 30, 200, 'Pantry', 3.5),
    inv('spring-onion', 60, 'g', 3, 4, 'Fridge', 0.9),
    inv('lentils', 400, 'g', 20, 300, 'Pantry', 1.9, undefined, 'Weighed cooked-equivalent', 'Lentils'),
    inv('honey', 200, 'g', 60, 600, 'Pantry', 5.2),
    inv('shrimp-garlic', 0, 'g', 18, 60, 'Freezer', 9.5, 100, 'Finished last week', 'Frozen shrimp'),
  ]

  const recipes: Recipe[] = LIBRARY_RECIPES.map((r) => ({ ...r }))
  recipes.find((r) => r.id === 'r-salmon-bento')!.rating = 5
  recipes.find((r) => r.id === 'r-overnight-oats')!.favorite = true
  recipes.find((r) => r.id === 'r-overnight-oats')!.rating = 4
  recipes.find((r) => r.id === 'r-teriyaki-bento')!.rating = 4

  const ws = weekStartOf(t)
  const E = (day: number, slot: PlanEntry['slot'], recipeId: string, servings = 1): PlanEntry => ({ id: uid('p_'), day, slot, recipeId, servings })
  const plans: AppData['plans'] = {
    [ws]: {
      weekStart: ws,
      updatedAt: new Date().toISOString(),
      entries: [
        E(0, 'breakfast', 'r-overnight-oats', 2), E(0, 'lunch', 'r-salmon-bento', 1), E(0, 'dinner', 'r-garlic-shrimp', 2),
        E(1, 'breakfast', 'r-avocado-egg-toast', 2), E(1, 'lunch', 'r-teriyaki-bento', 2), E(1, 'dinner', 'r-barley-veg-soup', 3),
        E(2, 'breakfast', 'r-fruit-yoghurt', 2), E(2, 'lunch', 'r-chickpea-salad', 2), E(2, 'dinner', 'r-cod-sweetpotato', 2),
        E(3, 'lunch', 'r-tofu-soba', 2), E(4, 'dinner', 'r-yakiniku-bowl', 2), E(5, 'snack', 'r-apple-pb', 1),
        E(6, 'breakfast', 'r-veggie-scramble', 2), E(6, 'lunch', 'r-salmon-bento', 1), E(6, 'snack', 'r-edamame-snack', 2),
      ],
    },
  }
  const prevWs = addDays(ws, -7)
  plans[prevWs] = {
    weekStart: prevWs,
    updatedAt: new Date().toISOString(),
    entries: [E(0, 'lunch', 'r-teriyaki-bento', 2), E(2, 'dinner', 'r-miso-salmon-pasta', 2), E(4, 'breakfast', 'r-overnight-oats', 2), E(5, 'dinner', 'r-barley-veg-soup', 4)],
  }

  const P = (daysAgo: number, store: string, lines: [string, string | undefined, number, Unit, number][]): GroceryPurchase => ({
    id: uid('g_'),
    date: addDays(t, -daysAgo),
    store,
    addedToInventory: true,
    extraction: 'none',
    lines: lines.map(([name, foodId, quantity, unit, price]) => ({
      id: uid('l_'),
      name,
      foodId,
      category: getFood(foodId)?.inventoryCategory ?? 'Pantry Essentials',
      quantity,
      unit,
      price,
    })),
  })
  const purchases: GroceryPurchase[] = [
    P(1, 'Morning market', [['Salmon', 'salmon', 300, 'g', 11.9], ['Chicken thighs & breast', 'chicken-grilled', 500, 'g', 7.8], ['Sourdough loaf', 'sourdough', 1, 'pcs', 5.5]]),
    P(3, 'Neighbourhood grocer', [['Bok choy', 'bok-choy', 300, 'g', 2.0], ['Avocado', 'avocado', 2, 'pcs', 2.6], ['Greek yoghurt', 'greek-yoghurt', 500, 'g', 4.3], ['Blueberries', 'berries', 125, 'g', 3.99], ['Tofu', 'tofu', 400, 'g', 2.1], ['Milk', 'milk', 1, 'l', 1.6]]),
    P(6, 'Supermarket', [['Broccoli', 'broccoli', 400, 'g', 2.2], ['Carrots', 'carrot', 1, 'kg', 1.2], ['Oranges', 'orange', 6, 'pcs', 3.2], ['Apples', 'apple', 4, 'pcs', 2.4], ['Eggs (10)', 'egg', 10, 'pcs', 3.6], ['Spinach', 'spinach', 200, 'g', 2.49]]),
    P(10, 'Supermarket', [['Edamame (frozen)', 'edamame', 500, 'g', 2.9], ['Mixed vegetables (frozen)', 'mixed-veg', 750, 'g', 2.6], ['Ginger', 'ginger', 80, 'g', 0.8], ['Garlic', 'garlic', 1, 'pcs', 0.9]]),
    P(14, 'Asian grocer', [['Mixed nuts', 'nuts', 250, 'g', 6.4], ['Frozen shrimp', 'shrimp-garlic', 400, 'g', 9.5], ['Rolled oats', 'oats-rolled', 1, 'kg', 2.9]]),
    P(20, 'Supermarket', [['Soba noodles', 'soba', 540, 'g', 3.5], ['Lentils', 'lentils', 500, 'g', 1.9], ['Chicken breast', 'chicken-grilled', 600, 'g', 8.4], ['Kiwi', 'kiwi', 6, 'pcs', 3.0]]),
    P(27, 'Asian grocer', [['Japanese rice 5 kg', 'rice-white', 5, 'kg', 14.5], ['Teriyaki sauce', 'sauce-teriyaki', 300, 'ml', 3.4], ['Sesame dressing', 'sauce-sesame', 250, 'ml', 3.9]]),
    P(33, 'Supermarket', [['Salmon', 'salmon', 400, 'g', 14.2], ['Brown rice', 'rice-brown', 1, 'kg', 3.9], ['Olive oil', 'olive-oil', 750, 'ml', 8.9]]),
    P(41, 'Morning market', [['Mango', 'mango', 2, 'pcs', 3.0], ['Papaya', 'papaya', 1, 'pcs', 2.5], ['Cod', 'cod', 300, 'g', 9.8]]),
  ]

  const S = (name: string, foodId: string | undefined, quantity: number, unit: Unit, source: ShoppingItem['source'] = 'manual'): ShoppingItem => ({
    id: uid('s_'), name, foodId, quantity, unit, category: getFood(foodId)?.inventoryCategory ?? 'Pantry Essentials', purchased: false, source, addedAt: new Date().toISOString(),
  })
  const shopping: ShoppingItem[] = [S('Frozen shrimp', 'shrimp-garlic', 400, 'g', 'low-stock'), S('Pearl barley', 'barley', 500, 'g'), S('Cod fillets', 'cod', 260, 'g'), S('Lemons', 'lemon', 3, 'pcs')]

  const family: FamilyMember[] = [
    { id: 'm_you', name: 'Me', color: '#B93A26', considerations: ['low-blood-pressure'], targets: { ...FDA_DV, waterMl: 2200 }, targetPreset: 'fda-dv', otherNotes: 'Example profile — edit to match you.' },
    { id: 'm_partner', name: 'Partner', color: '#6E7A3C', considerations: ['high-cholesterol'], targets: HEART_TARGETS(2200), targetPreset: 'heart', otherNotes: 'Example profile — targets should be confirmed with their clinician.' },
    { id: 'm_kid', name: 'Kiddo', color: '#C9952E', age: 9, considerations: [], targets: { ...FDA_DV, kcal: 1700, protein: 34, carbs: 230, fat: 60, satFat: 18, sodium: 1800, addedSugar: 40, fiber: 25, waterMl: 1600 }, targetPreset: 'custom', otherNotes: 'Example child profile — check targets with your paediatrician.' },
  ]

  const intake: IntakeLog[] = []
  const logRecipe = (memberId: string, daysAgo: number, slot: IntakeLog['slot'], recipeId: string, servings = 1) => {
    const r = recipes.find((x) => x.id === recipeId)!
    const n = recipeNutrition(r)
    const nutrients = { ...n.totals }
    for (const k of Object.keys(nutrients) as (keyof typeof nutrients)[]) if (nutrients[k] !== undefined) nutrients[k] = (nutrients[k] as number) * servings
    intake.push({ id: uid('n_'), memberId, date: addDays(t, -daysAgo), slot, label: r.name, recipeId, servings, nutrients, coverage: n.coverage })
  }
  for (let d = 1; d <= 6; d++) {
    logRecipe('m_you', d, 'breakfast', d % 2 ? 'r-overnight-oats' : 'r-avocado-egg-toast')
    logRecipe('m_you', d, 'lunch', d % 3 ? 'r-salmon-bento' : 'r-teriyaki-bento')
    logRecipe('m_you', d, 'dinner', ['r-garlic-shrimp', 'r-barley-veg-soup', 'r-cod-sweetpotato'][d % 3])
    logRecipe('m_partner', d, 'breakfast', 'r-overnight-oats')
    logRecipe('m_partner', d, 'lunch', d % 2 ? 'r-chickpea-salad' : 'r-tofu-soba')
    logRecipe('m_partner', d, 'dinner', d % 2 ? 'r-yakiniku-bowl' : 'r-cod-sweetpotato')
    logRecipe('m_kid', d, 'breakfast', 'r-fruit-yoghurt')
    logRecipe('m_kid', d, 'lunch', 'r-teriyaki-bento')
    logRecipe('m_kid', d, 'snack', 'r-apple-pb')
  }
  logRecipe('m_you', 0, 'breakfast', 'r-overnight-oats')
  logRecipe('m_partner', 0, 'breakfast', 'r-overnight-oats')

  const bp: BPLog[] = [
    [6, 98, 62, 72], [5, 101, 64, 70], [4, 96, 60, 75], [3, 99, 63, 71], [2, 103, 66, 69], [1, 97, 61, 73],
  ].map(([d, s, di, p]) => ({ id: uid('bp_'), memberId: 'm_you', at: `${addDays(t, -d)}T07:15:00`, systolic: s, diastolic: di, pulse: p }))

  const hydration = [1, 2, 3, 4, 5, 6].flatMap((d) => [
    { memberId: 'm_you', date: addDays(t, -d), ml: 1500 + ((d * 173) % 700) },
    { memberId: 'm_partner', date: addDays(t, -d), ml: 1700 + ((d * 211) % 600) },
  ])
  hydration.push({ memberId: 'm_you', date: t, ml: 500 })

  const A = (daysAgo: number, name: string, recipeId: string | undefined, artFoods: string[], rating: number, notes: string, ingredients: string[]): ArchiveEntry => {
    const r = recipes.find((x) => x.id === recipeId)
    return { id: uid('a_'), name, date: addDays(t, -daysAgo), recipeId, artFoods, ingredients, rating, notes, nutrients: r ? recipeNutrition(r).totals : undefined, createdAt: new Date().toISOString() }
  }
  const archive: ArchiveEntry[] = [
    A(1, 'Monday salmon bento', 'r-salmon-bento', ['rice-brown', 'salmon', 'spinach', 'orange'], 5, 'Packed at 6:10. Salmon still moist at lunch — keep the skin on.', ['Brown rice', 'Salmon', 'Sesame spinach', 'Orange']),
    A(3, 'Berry overnight oats', 'r-overnight-oats', ['oatmeal', 'berries', 'nuts'], 4, 'A little too thick — add 20 ml more milk next time.', ['Oats', 'Milk', 'Chia', 'Blueberries', 'Walnuts']),
    A(5, 'Teriyaki chicken bento', 'r-teriyaki-bento', ['rice-white', 'chicken-teriyaki', 'broccoli', 'egg'], 4, 'Kids loved it. Reduce sauce by half for sodium.', ['Rice', 'Teriyaki chicken', 'Broccoli', 'Egg']),
    A(8, 'Sunday soup pot', 'r-barley-veg-soup', ['barley', 'lentils', 'carrot', 'cabbage'], 5, 'Freezes beautifully. Made 4 portions.', ['Barley', 'Lentils', 'Carrot', 'Cabbage', 'Onion']),
    A(12, 'Tropical yoghurt bowl', 'r-fruit-yoghurt', ['greek-yoghurt', 'mango', 'kiwi', 'papaya'], 3, 'Papaya was underripe.', ['Greek yoghurt', 'Mango', 'Papaya', 'Kiwi', 'Nuts']),
    A(15, 'Cold soba with tofu', 'r-tofu-soba', ['soba', 'tofu', 'edamame', 'cucumber-salad'], 4, 'Perfect for a warm day.', ['Soba', 'Tofu', 'Edamame', 'Cucumber']),
  ]

  return {
    version: DATA_VERSION,
    inventory,
    recipes,
    purchases,
    shopping,
    plans,
    planTemplates: [],
    family,
    intake,
    bp,
    hydration,
    archive,
    settings: { householdName: 'My kitchen', activeMemberId: 'm_you', currency: 'USD' },
  }
}

export function emptyData(): AppData {
  return {
    version: DATA_VERSION,
    inventory: [],
    recipes: LIBRARY_RECIPES.map((r) => ({ ...r })),
    purchases: [],
    shopping: [],
    plans: {},
    planTemplates: [],
    family: [{ id: 'm_you', name: 'Me', color: '#B93A26', considerations: [], targets: { ...FDA_DV }, targetPreset: 'fda-dv' }],
    intake: [],
    bp: [],
    hydration: [],
    archive: [],
    settings: { householdName: 'My kitchen', activeMemberId: 'm_you', currency: 'USD' },
  }
}
