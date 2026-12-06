export type Vessel = 'jar' | 'bowl' | 'plate' | 'glass' | 'board'

export interface BreakfastBase {
  id: string
  name: string
  jp: string
  vessel: Vessel
  blurb: string
  base: { foodId: string; grams: number }[]
  /** Additional base ingredients the user may add or swap in. */
  baseOptions: string[]
  toppings: string[]
  defaultToppings: { foodId: string; grams: number }[]
  prepMin: number
}

export const SIZE_FACTOR = { S: 0.75, M: 1, L: 1.3 } as const

export const BREAKFAST_BASES: BreakfastBase[] = [
  {
    id: 'overnight-oats', name: 'Overnight oats', jp: 'オーバーナイトオーツ', vessel: 'jar', prepMin: 5,
    blurb: 'Rolled oats soaked in milk overnight with chia — soluble-fibre rich and ready at 6 a.m.',
    base: [{ foodId: 'oats-rolled', grams: 45 }, { foodId: 'milk', grams: 150 }, { foodId: 'chia', grams: 10 }],
    baseOptions: ['oats-rolled', 'milk', 'soy-milk', 'greek-yoghurt', 'chia', 'peanut-butter'],
    toppings: ['berries', 'strawberry', 'banana', 'mango', 'kiwi', 'apple', 'nuts', 'granola', 'honey', 'maple-syrup'],
    defaultToppings: [{ foodId: 'berries', grams: 50 }, { foodId: 'nuts', grams: 10 }],
  },
  {
    id: 'yoghurt-bowl', name: 'Greek yoghurt bowl', jp: 'ヨーグルトボウル', vessel: 'bowl', prepMin: 4,
    blurb: 'Thick strained yoghurt, crunchy granola and fresh-cut fruit.',
    base: [{ foodId: 'greek-yoghurt', grams: 180 }],
    baseOptions: ['greek-yoghurt', 'oats-rolled', 'chia'],
    toppings: ['granola', 'berries', 'strawberry', 'kiwi', 'mango', 'papaya', 'banana', 'nuts', 'chia', 'honey'],
    defaultToppings: [{ foodId: 'granola', grams: 25 }, { foodId: 'strawberry', grams: 50 }, { foodId: 'kiwi', grams: 35 }],
  },
  {
    id: 'sourdough-toast', name: 'Sourdough toast', jp: 'サワードウトースト', vessel: 'plate', prepMin: 6,
    blurb: 'Two thick slices, toasted dark, with whatever the fridge offers.',
    base: [{ foodId: 'sourdough', grams: 64 }],
    baseOptions: ['sourdough', 'bread-ww', 'butter', 'olive-oil', 'peanut-butter'],
    toppings: ['tomato', 'egg', 'smoked-salmon', 'cheddar', 'spinach', 'avocado', 'banana', 'honey', 'spring-onion', 'sesame-seeds'],
    defaultToppings: [{ foodId: 'tomato', grams: 60 }, { foodId: 'olive-oil', grams: 5 }],
  },
  {
    id: 'avocado-toast', name: 'Avocado toast', jp: 'アボカドトースト', vessel: 'plate', prepMin: 8,
    blurb: 'Smashed avocado on whole-grain toast, lemon, seeds and a soft egg.',
    base: [{ foodId: 'bread-ww', grams: 64 }, { foodId: 'avocado', grams: 75 }],
    baseOptions: ['bread-ww', 'sourdough', 'avocado', 'lemon'],
    toppings: ['egg', 'tomato', 'smoked-salmon', 'spinach', 'sesame-seeds', 'spring-onion', 'chia', 'lemon'],
    defaultToppings: [{ foodId: 'egg', grams: 50 }, { foodId: 'sesame-seeds', grams: 3 }, { foodId: 'lemon', grams: 5 }],
  },
  {
    id: 'egg-plate', name: 'Egg breakfast', jp: '卵の朝食', vessel: 'plate', prepMin: 10,
    blurb: 'Soft scrambled eggs, greens and a slice of whole-grain toast.',
    base: [{ foodId: 'egg-scrambled', grams: 100 }, { foodId: 'bread-ww', grams: 32 }],
    baseOptions: ['egg-scrambled', 'egg', 'bread-ww', 'sourdough', 'tofu', 'butter', 'olive-oil'],
    toppings: ['spinach', 'tomato', 'mushroom', 'avocado', 'cheddar', 'smoked-salmon', 'spring-onion', 'bell-pepper'],
    defaultToppings: [{ foodId: 'spinach', grams: 40 }, { foodId: 'tomato', grams: 60 }],
  },
  {
    id: 'pancakes', name: 'Pancakes', jp: 'パンケーキ', vessel: 'plate', prepMin: 20,
    blurb: 'A short stack with fruit and a modest pour of syrup.',
    base: [{ foodId: 'pancake', grams: 114 }],
    baseOptions: ['pancake', 'butter', 'greek-yoghurt'],
    toppings: ['berries', 'strawberry', 'banana', 'maple-syrup', 'honey', 'greek-yoghurt', 'nuts'],
    defaultToppings: [{ foodId: 'berries', grams: 50 }, { foodId: 'maple-syrup', grams: 15 }],
  },
  {
    id: 'banana-bread', name: 'Banana bread', jp: 'バナナブレッド', vessel: 'board', prepMin: 3,
    blurb: 'A thick slice of homemade loaf with yoghurt and nuts on the side.',
    base: [{ foodId: 'banana-bread', grams: 60 }],
    baseOptions: ['banana-bread', 'butter', 'peanut-butter', 'greek-yoghurt'],
    toppings: ['greek-yoghurt', 'nuts', 'berries', 'banana', 'honey'],
    defaultToppings: [{ foodId: 'greek-yoghurt', grams: 60 }, { foodId: 'nuts', grams: 10 }],
  },
  {
    id: 'fruit-plate', name: 'Fresh fruit', jp: 'フルーツ盛り', vessel: 'board', prepMin: 6,
    blurb: 'A seasonal fruit board — kiwi, citrus, mango, grapes.',
    base: [{ foodId: 'kiwi', grams: 70 }, { foodId: 'orange', grams: 90 }],
    baseOptions: ['kiwi', 'orange', 'grapes', 'mango', 'papaya', 'berries', 'strawberry', 'apple', 'banana'],
    toppings: ['greek-yoghurt', 'nuts', 'chia', 'honey', 'granola'],
    defaultToppings: [{ foodId: 'grapes', grams: 60 }, { foodId: 'nuts', grams: 10 }],
  },
  {
    id: 'smoothie', name: 'Smoothie', jp: 'スムージー', vessel: 'glass', prepMin: 5,
    blurb: 'Blended fruit, greens and yoghurt — keep it whole-fruit, not juice.',
    base: [{ foodId: 'banana', grams: 80 }, { foodId: 'berries', grams: 70 }, { foodId: 'milk', grams: 150 }],
    baseOptions: ['banana', 'berries', 'mango', 'strawberry', 'spinach', 'greek-yoghurt', 'milk', 'soy-milk', 'oats-rolled', 'peanut-butter'],
    toppings: ['chia', 'nuts', 'granola', 'honey'],
    defaultToppings: [{ foodId: 'chia', grams: 5 }],
  },
  {
    id: 'breakfast-sandwich', name: 'Breakfast sandwich', jp: '朝サンド', vessel: 'plate', prepMin: 10,
    blurb: 'Egg, greens and tomato between two slices of toasted whole-wheat.',
    base: [{ foodId: 'bread-ww', grams: 64 }, { foodId: 'egg', grams: 50 }],
    baseOptions: ['bread-ww', 'sourdough', 'egg', 'egg-scrambled', 'tofu', 'smoked-salmon', 'chicken-grilled'],
    toppings: ['lettuce', 'tomato', 'avocado', 'cheddar', 'spinach', 'cucumber-salad', 'butter'],
    defaultToppings: [{ foodId: 'lettuce', grams: 15 }, { foodId: 'tomato', grams: 40 }],
  },
]

export const getBreakfastBase = (id: string) => BREAKFAST_BASES.find((b) => b.id === id) ?? BREAKFAST_BASES[0]
