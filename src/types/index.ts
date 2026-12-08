// ─────────────────────────────────────────────────────────────
// 6AMBOX domain model
// Shapes are kept flat & serialisable so they map 1:1 onto
// Supabase tables later (see supabase/schema.sql).
// ─────────────────────────────────────────────────────────────

export type ISODate = string // YYYY-MM-DD
export type ISODateTime = string

/** Nutrients per 100 g of edible food. Optional fields are only shown when a value is available. */
export interface Nutrients {
  kcal: number
  protein: number // g
  carbs: number // g
  fat: number // g
  satFat: number // g
  transFat?: number // g
  fiber: number // g
  sodium: number // mg
  addedSugar?: number // g
  cholesterol?: number // mg
}

export type NutrientKey = keyof Nutrients

export type FoodGroup =
  | 'carb'
  | 'protein'
  | 'vegetable'
  | 'fruit'
  | 'side'
  | 'sauce'
  | 'topping'
  | 'dairy'
  | 'pantry'

export type ArtKind =
  | 'rice' | 'brownrice' | 'noodles' | 'bread' | 'wholewheat' | 'sweetpotato' | 'oatmeal' | 'pancake' | 'bananabread' | 'granola' | 'barley' | 'pasta'
  | 'teriyaki' | 'chicken' | 'salmon' | 'shrimp' | 'beef' | 'tofu' | 'egg' | 'scrambled' | 'smokedsalmon' | 'cod' | 'lentils' | 'chickpeas' | 'cheese'
  | 'broccoli' | 'bokchoy' | 'spinach' | 'carrot' | 'cucumber' | 'edamame' | 'mixedveg' | 'tomato' | 'avocado' | 'mushroom' | 'pepper' | 'cabbage' | 'onion' | 'garlic' | 'ginger' | 'lettuce'
  | 'kiwi' | 'orange' | 'grapes' | 'mango' | 'papaya' | 'berries' | 'strawberry' | 'banana' | 'apple' | 'lemon'
  | 'yoghurt' | 'nuts' | 'chia' | 'milk' | 'butter' | 'peanutbutter'
  | 'sauce-sesame' | 'sauce-teriyaki' | 'sauce-garlic' | 'sauce-lemon' | 'sauce-soy' | 'honey' | 'syrup' | 'oil' | 'miso'
  | 'sesame' | 'springonion' | 'shallots' | 'generic'

export type NutritionSourceKind = 'usda' | 'composite'

/** A reference food in the 6AMBOX nutrition library. */
export interface Food {
  id: string
  name: string
  group: FoodGroup
  art: ArtKind
  per100g: Nutrients
  /** Default single portion in grams. */
  portion: number
  /** Increment used by +/- controls. */
  step: number
  /** Grams per natural piece, when a piece unit makes sense (egg, kiwi…). */
  gramsPerPiece?: number
  pieceName?: string
  /** Data provenance — the USDA FoodData Central description used, or the components of a composite estimate. */
  source: { kind: NutritionSourceKind; description: string }
  tags?: Array<'soluble-fiber' | 'omega-3' | 'whole-grain' | 'legume' | 'high-sodium' | 'high-sat-fat' | 'plant-protein' | 'fish'>
  inventoryCategory: InventoryCategory
  color: string
}

// ── Inventory ────────────────────────────────────────────────
export type InventoryCategory =
  | 'Vegetables'
  | 'Fruits'
  | 'Meat & Poultry'
  | 'Seafood'
  | 'Eggs & Dairy'
  | 'Grains & Carbs'
  | 'Condiments & Sauces'
  | 'Pantry Essentials'
  | 'Frozen'

export type Unit = 'g' | 'kg' | 'ml' | 'l' | 'pcs' | 'pack' | 'slice' | 'tbsp' | 'tsp' | 'cup'
export type StorageLocation = 'Fridge' | 'Freezer' | 'Pantry' | 'Counter' | 'Fridge door'

export interface InventoryItem {
  id: string
  name: string
  foodId?: string
  category: InventoryCategory
  quantity: number
  unit: Unit
  purchaseDate: ISODate
  expirationDate?: ISODate
  location: StorageLocation
  price?: number
  notes?: string
  lowStockAt?: number
  image?: string // data URL (future: Supabase storage URL)
  updatedAt: ISODateTime
}

// ── Recipes & meals ──────────────────────────────────────────
export type Difficulty = 'Easy' | 'Medium' | 'Involved'
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface RecipeIngredient {
  id: string
  foodId?: string
  name: string
  amount: number
  unit: Unit
  optional?: boolean
}

export interface Substitution {
  ingredient: string
  swap: string
  why?: string
}

export interface BentoPlacement {
  uid: string
  foodId: string
  grams: number
  compartmentId: string
  /** Optional hand-tuning of how the food is arranged in its well (photo cut-outs). */
  arrange?: PlacementArrange
}

export interface PlacementArrange {
  /** Re-roll of the natural arrangement. */
  seed?: number
  /** Piece size multiplier, 0.6–1.6. */
  scale?: number
  /** Offset as a fraction of the well's width / height, −0.3…0.3. */
  dx?: number
  dy?: number
  /** Layer order among foods sharing a well (higher = on top). */
  z?: number
  /** Rotation of the whole portion, degrees. */
  rot?: number
}

export interface BentoConfig {
  boxId: string
  layoutId?: string
  compartmentLabels?: Record<string, string>
  placements: BentoPlacement[]
}

export interface BreakfastConfig {
  baseId: string
  size: 'S' | 'M' | 'L'
  items: { uid: string; foodId: string; grams: number; role: 'base' | 'topping' }[]
}

export type RecipeOrigin = 'library' | 'user' | 'bento' | 'breakfast'

export interface Recipe {
  id: string
  name: string
  description?: string
  image?: string
  prepMin: number
  cookMin: number
  difficulty: Difficulty
  servings: number
  ingredients: RecipeIngredient[]
  steps: string[]
  substitutions: Substitution[]
  mealTypes: MealSlot[]
  tags: string[]
  rating?: number
  favorite?: boolean
  origin: RecipeOrigin
  bento?: BentoConfig
  breakfast?: BreakfastConfig
  notes?: string
  createdAt: ISODateTime
  updatedAt: ISODateTime
}

// ── Grocery ──────────────────────────────────────────────────
export interface PurchaseLine {
  id: string
  name: string
  foodId?: string
  category: InventoryCategory
  quantity: number
  unit: Unit
  price: number
}

export interface GroceryPurchase {
  id: string
  date: ISODate
  store: string
  lines: PurchaseLine[]
  receiptImage?: string
  /** Receipt awaiting future AI-assisted extraction (Supabase Edge Function). */
  extraction?: 'none' | 'pending' | 'done'
  addedToInventory: boolean
  notes?: string
}

export interface ShoppingItem {
  id: string
  name: string
  foodId?: string
  quantity: number
  unit: Unit
  category: InventoryCategory
  purchased: boolean
  price?: number
  source: 'manual' | 'planner' | 'recipe' | 'bento' | 'low-stock'
  addedAt: ISODateTime
}

// ── Planner ──────────────────────────────────────────────────
export interface PlanEntry {
  id: string
  day: number // 0 = Monday … 6 = Sunday
  slot: MealSlot
  recipeId: string
  servings: number
}

export interface WeekPlan {
  weekStart: ISODate // Monday
  entries: PlanEntry[]
  note?: string
  updatedAt: ISODateTime
}

export interface PlanTemplate {
  id: string
  name: string
  entries: PlanEntry[]
  createdAt: ISODateTime
  fromWeek: ISODate
}

// ── Family nutrition ─────────────────────────────────────────
export type HealthConsideration = 'high-cholesterol' | 'low-blood-pressure'

export interface NutrientTargets {
  kcal: number
  protein: number
  carbs: number
  fat: number
  satFat: number // upper limit
  transFat: number // upper limit
  fiber: number // minimum
  sodium: number // upper limit (mg)
  addedSugar: number // upper limit
  waterMl: number
}

export interface FamilyMember {
  id: string
  name: string
  color: string
  age?: number
  considerations: HealthConsideration[]
  otherNotes?: string
  targets: NutrientTargets
  targetPreset: 'fda-dv' | 'heart' | 'custom'
}

export interface IntakeLog {
  id: string
  memberId: string
  date: ISODate
  slot: MealSlot
  label: string
  recipeId?: string
  servings: number
  nutrients: Nutrients
  /** Share of recipe ingredients that had nutrition data. */
  coverage: number
}

export interface BPLog {
  id: string
  memberId: string
  at: ISODateTime
  systolic: number
  diastolic: number
  pulse?: number
  note?: string
}

export interface HydrationLog {
  memberId: string
  date: ISODate
  ml: number
}

// ── Archive ──────────────────────────────────────────────────
export interface ArchiveEntry {
  id: string
  name: string
  date: ISODate
  photo?: string
  recipeId?: string
  artFoods: string[] // foodIds used for illustrated cover when no photo
  ingredients: string[]
  nutrients?: Nutrients
  rating: number
  notes?: string
  createdAt: ISODateTime
}

export interface AppData {
  version: number
  inventory: InventoryItem[]
  recipes: Recipe[]
  purchases: GroceryPurchase[]
  shopping: ShoppingItem[]
  plans: Record<ISODate, WeekPlan>
  planTemplates: PlanTemplate[]
  family: FamilyMember[]
  intake: IntakeLog[]
  bp: BPLog[]
  hydration: HydrationLog[]
  archive: ArchiveEntry[]
  settings: { householdName: string; activeMemberId?: string; currency: string }
}
