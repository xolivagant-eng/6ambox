import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type {
  AppData, ArchiveEntry, BPLog, FamilyMember, GroceryPurchase, InventoryCategory, InventoryItem, IntakeLog, ISODate,
  MealSlot, PlanEntry, PlanTemplate, PurchaseLine, Recipe, ShoppingItem, StorageLocation, Unit,
} from '@/types'
import { createStorage } from '@/lib/storage'
import { buildSeed, emptyData, DATA_VERSION } from '@/data/seed'
import { uid } from '@/utils/id'
import { addDays, today } from '@/utils/date'
import { deductFoods, mergeShopping, normName, recipeNeeds, type DeductionLine } from '@/utils/matching'
import { recipeNutrition, scale } from '@/utils/nutrition'
import { getFood } from '@/data/foods'
import { LIBRARY_RECIPES } from '@/data/recipes'

export const SHELF_LIFE_DAYS: Record<InventoryCategory, number> = {
  Vegetables: 7, Fruits: 7, 'Meat & Poultry': 3, Seafood: 2, 'Eggs & Dairy': 14, 'Grains & Carbs': 180,
  'Condiments & Sauces': 180, 'Pantry Essentials': 365, Frozen: 120,
}
export const DEFAULT_LOCATION: Record<InventoryCategory, StorageLocation> = {
  Vegetables: 'Fridge', Fruits: 'Counter', 'Meat & Poultry': 'Fridge', Seafood: 'Fridge', 'Eggs & Dairy': 'Fridge',
  'Grains & Carbs': 'Pantry', 'Condiments & Sauces': 'Fridge door', 'Pantry Essentials': 'Pantry', Frozen: 'Freezer',
}

type Status = 'loading' | 'ready' | 'error'

interface Store {
  data: AppData
  status: Status
  error?: string
  storageName: string
  update: (fn: (d: AppData) => AppData) => void
  // inventory
  saveInventoryItem: (item: Omit<InventoryItem, 'id' | 'updatedAt'> & { id?: string }) => void
  deleteInventoryItem: (id: string) => void
  adjustQuantity: (id: string, delta: number) => void
  stockLines: (lines: Omit<PurchaseLine, 'id' | 'price'>[] & { price?: number }[], date?: ISODate) => number
  // recipes
  saveRecipe: (r: Recipe) => void
  deleteRecipe: (id: string) => void
  rateRecipe: (id: string, rating: number) => void
  toggleFavorite: (id: string) => void
  cookRecipe: (recipeId: string, servings: number, opts?: { logFor?: string[]; slot?: MealSlot; archive?: boolean }) => DeductionLine[]
  consumeFoods: (needs: { foodId?: string; name: string; grams?: number }[]) => DeductionLine[]
  // shopping & purchases
  addShopping: (items: ShoppingItem[]) => { added: number; merged: number }
  updateShopping: (id: string, patch: Partial<ShoppingItem>) => void
  removeShopping: (id: string) => void
  checkoutShopping: (store: string, date: ISODate) => number
  savePurchase: (p: GroceryPurchase, addToInventory: boolean) => void
  deletePurchase: (id: string) => void
  stockPurchase: (id: string) => number
  // planner
  setWeekEntries: (weekStart: ISODate, fn: (e: PlanEntry[]) => PlanEntry[]) => void
  saveTemplate: (name: string, weekStart: ISODate) => void
  deleteTemplate: (id: string) => void
  // family
  saveMember: (m: FamilyMember) => void
  deleteMember: (id: string) => void
  logIntake: (log: Omit<IntakeLog, 'id'>) => void
  deleteIntake: (id: string) => void
  addBP: (log: Omit<BPLog, 'id'>) => void
  deleteBP: (id: string) => void
  addWater: (memberId: string, date: ISODate, ml: number) => void
  // archive
  saveArchive: (e: ArchiveEntry) => void
  deleteArchive: (id: string) => void
  // data management
  resetToSample: () => void
  clearAll: () => void
  importData: (json: string) => void
}

const Ctx = createContext<Store | null>(null)

const nowIso = () => new Date().toISOString()

/** Brings older saved data up to the current shape. */
function migrate(d: AppData): AppData {
  const base = emptyData()
  const merged: AppData = { ...base, ...d, settings: { ...base.settings, ...d.settings } }
  // ensure library recipes that were added in later versions exist
  for (const r of LIBRARY_RECIPES) if (!merged.recipes.some((x) => x.id === r.id)) merged.recipes.push({ ...r })
  merged.version = DATA_VERSION
  return merged
}

/** Adds stock to the inventory, merging with an existing row of the same food & unit. */
function addStock(inv: InventoryItem[], line: { name: string; foodId?: string; category: InventoryCategory; quantity: number; unit: Unit; price?: number }, date: ISODate): InventoryItem[] {
  const existing = inv.find(
    (i) => i.unit === line.unit && ((line.foodId && i.foodId === line.foodId) || normName(i.name) === normName(line.name)),
  )
  const shelf = SHELF_LIFE_DAYS[line.category] ?? 7
  if (existing) {
    return inv.map((i) =>
      i.id === existing.id
        ? {
            ...i,
            quantity: Math.round((i.quantity + line.quantity) * 100) / 100,
            purchaseDate: date,
            expirationDate: i.quantity <= 0 || !i.expirationDate ? addDays(date, shelf) : i.expirationDate,
            price: line.price ?? i.price,
            updatedAt: nowIso(),
          }
        : i,
    )
  }
  return [
    {
      id: uid('i_'),
      name: line.name,
      foodId: line.foodId,
      category: line.category,
      quantity: line.quantity,
      unit: line.unit,
      purchaseDate: date,
      expirationDate: addDays(date, shelf),
      location: DEFAULT_LOCATION[line.category] ?? 'Fridge',
      price: line.price,
      updatedAt: nowIso(),
    },
    ...inv,
  ]
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const storage = useMemo(() => createStorage(), [])
  const [data, setData] = useState<AppData>(() => emptyData())
  const [status, setStatus] = useState<Status>('loading')
  const [error, setError] = useState<string>()
  const loaded = useRef(false)

  useEffect(() => {
    let alive = true
    storage
      .load()
      .then((d) => {
        if (!alive) return
        setData(d ? migrate(d) : buildSeed())
        setStatus('ready')
      })
      .catch((e: Error) => {
        if (!alive) return
        setError(e.message)
        setData(buildSeed())
        setStatus('error')
      })
      .finally(() => {
        loaded.current = true
      })
    return () => {
      alive = false
    }
  }, [storage])

  // Debounced persistence
  useEffect(() => {
    if (!loaded.current) return
    const t = setTimeout(() => {
      storage.save(data).then(
        () => setError((prev) => (prev?.startsWith('Browser storage') ? undefined : prev)),
        (e: Error) => setError(e.message),
      )
    }, 250)
    return () => clearTimeout(t)
  }, [data, storage])

  const update = useCallback((fn: (d: AppData) => AppData) => setData((d) => fn(d)), [])

  const store = useMemo<Store>(() => {
    const cookRecipe: Store['cookRecipe'] = (recipeId, servings, opts = {}) => {
      const d = data
      const r = d.recipes.find((x) => x.id === recipeId)
      if (!r) return []
      {
        const factor = servings / Math.max(1, r.servings)
        const res = deductFoods(d.inventory, recipeNeeds(r, factor))
        const n = recipeNutrition(r)
        const intake: IntakeLog[] = (opts.logFor ?? []).map((memberId) => ({
          id: uid('n_'),
          memberId,
          date: today(),
          slot: opts.slot ?? r.mealTypes[0] ?? 'lunch',
          label: r.name,
          recipeId: r.id,
          servings: 1,
          nutrients: n.totals,
          coverage: n.coverage,
        }))
        const archive: ArchiveEntry[] = opts.archive
          ? [{
              id: uid('a_'),
              name: r.name,
              date: today(),
              recipeId: r.id,
              photo: r.image,
              artFoods: r.ingredients.map((i) => i.foodId).filter((x): x is string => !!x).slice(0, 5),
              ingredients: r.ingredients.map((i) => i.name),
              nutrients: n.totals,
              rating: r.rating ?? 0,
              notes: '',
              createdAt: nowIso(),
            }]
          : []
        setData({ ...d, inventory: res.inventory, intake: [...d.intake, ...intake], archive: [...archive, ...d.archive] })
        return res.log
      }
    }

    return {
      data,
      status,
      error,
      storageName: storage.name,
      update,

      saveInventoryItem: (item) =>
        update((d) => {
          if (item.id && d.inventory.some((i) => i.id === item.id))
            return { ...d, inventory: d.inventory.map((i) => (i.id === item.id ? ({ ...i, ...item, updatedAt: nowIso() } as InventoryItem) : i)) }
          return { ...d, inventory: [{ ...item, id: uid('i_'), updatedAt: nowIso() } as InventoryItem, ...d.inventory] }
        }),
      deleteInventoryItem: (id) => update((d) => ({ ...d, inventory: d.inventory.filter((i) => i.id !== id) })),
      adjustQuantity: (id, delta) =>
        update((d) => ({
          ...d,
          inventory: d.inventory.map((i) => (i.id === id ? { ...i, quantity: Math.max(0, Math.round((i.quantity + delta) * 100) / 100), updatedAt: nowIso() } : i)),
        })),
      stockLines: (lines, date = today()) => {
        update((d) => {
          let inv = d.inventory
          for (const l of lines as (Omit<PurchaseLine, 'id' | 'price'> & { price?: number })[]) inv = addStock(inv, l, date)
          return { ...d, inventory: inv }
        })
        return lines.length
      },

      saveRecipe: (r) =>
        update((d) => ({
          ...d,
          recipes: d.recipes.some((x) => x.id === r.id)
            ? d.recipes.map((x) => (x.id === r.id ? { ...r, updatedAt: nowIso() } : x))
            : [{ ...r, createdAt: r.createdAt ?? nowIso(), updatedAt: nowIso() }, ...d.recipes],
        })),
      deleteRecipe: (id) =>
        update((d) => {
          const plans = Object.fromEntries(
            Object.entries(d.plans).map(([k, p]) => [k, { ...p, entries: p.entries.filter((e) => e.recipeId !== id) }]),
          )
          return { ...d, recipes: d.recipes.filter((r) => r.id !== id), plans }
        }),
      rateRecipe: (id, rating) => update((d) => ({ ...d, recipes: d.recipes.map((r) => (r.id === id ? { ...r, rating } : r)) })),
      toggleFavorite: (id) => update((d) => ({ ...d, recipes: d.recipes.map((r) => (r.id === id ? { ...r, favorite: !r.favorite } : r)) })),
      cookRecipe,
      consumeFoods: (needs) => {
        const res = deductFoods(data.inventory, needs)
        setData({ ...data, inventory: res.inventory })
        return res.log
      },

      addShopping: (items) => {
        const m = mergeShopping(data.shopping, items)
        setData({ ...data, shopping: m.list })
        return { added: m.added, merged: m.merged }
      },
      updateShopping: (id, patch) => update((d) => ({ ...d, shopping: d.shopping.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
      removeShopping: (id) => update((d) => ({ ...d, shopping: d.shopping.filter((s) => s.id !== id) })),
      checkoutShopping: (storeName, date) => {
        const d = data
        const bought = d.shopping.filter((s) => s.purchased)
        if (!bought.length) return 0
        {
          const lines: PurchaseLine[] = bought.map((s) => ({ id: uid('l_'), name: s.name, foodId: s.foodId, category: s.category, quantity: s.quantity, unit: s.unit, price: s.price ?? 0 }))
          let inv = d.inventory
          for (const l of lines) inv = addStock(inv, l, date)
          const purchase: GroceryPurchase = { id: uid('g_'), date, store: storeName || 'Shopping trip', lines, addedToInventory: true, extraction: 'none' }
          setData({ ...d, inventory: inv, purchases: [purchase, ...d.purchases], shopping: d.shopping.filter((s) => !s.purchased) })
        }
        return bought.length
      },
      savePurchase: (p, addToInventory) =>
        update((d) => {
          const exists = d.purchases.some((x) => x.id === p.id)
          let inv = d.inventory
          let purchase = p
          if (addToInventory && !p.addedToInventory) {
            for (const l of p.lines) inv = addStock(inv, l, p.date)
            purchase = { ...p, addedToInventory: true }
          }
          return {
            ...d,
            inventory: inv,
            purchases: exists ? d.purchases.map((x) => (x.id === p.id ? purchase : x)) : [purchase, ...d.purchases].sort((a, b) => b.date.localeCompare(a.date)),
          }
        }),
      deletePurchase: (id) => update((d) => ({ ...d, purchases: d.purchases.filter((p) => p.id !== id) })),
      stockPurchase: (id) => {
        const d = data
        const p = d.purchases.find((x) => x.id === id)
        if (!p || p.addedToInventory) return 0
        let inv = d.inventory
        for (const l of p.lines) inv = addStock(inv, l, p.date)
        setData({ ...d, inventory: inv, purchases: d.purchases.map((x) => (x.id === id ? { ...x, addedToInventory: true } : x)) })
        return p.lines.length
      },

      setWeekEntries: (weekStart, fn) =>
        update((d) => {
          const cur = d.plans[weekStart] ?? { weekStart, entries: [], updatedAt: nowIso() }
          return { ...d, plans: { ...d.plans, [weekStart]: { ...cur, entries: fn(cur.entries), updatedAt: nowIso() } } }
        }),
      saveTemplate: (name, weekStart) =>
        update((d) => {
          const p = d.plans[weekStart]
          if (!p) return d
          const t: PlanTemplate = { id: uid('t_'), name, entries: p.entries.map((e) => ({ ...e })), createdAt: nowIso(), fromWeek: weekStart }
          return { ...d, planTemplates: [t, ...d.planTemplates] }
        }),
      deleteTemplate: (id) => update((d) => ({ ...d, planTemplates: d.planTemplates.filter((t) => t.id !== id) })),

      saveMember: (m) => update((d) => ({ ...d, family: d.family.some((x) => x.id === m.id) ? d.family.map((x) => (x.id === m.id ? m : x)) : [...d.family, m] })),
      deleteMember: (id) =>
        update((d) => ({
          ...d,
          family: d.family.filter((m) => m.id !== id),
          intake: d.intake.filter((l) => l.memberId !== id),
          bp: d.bp.filter((l) => l.memberId !== id),
          hydration: d.hydration.filter((l) => l.memberId !== id),
          settings: { ...d.settings, activeMemberId: d.settings.activeMemberId === id ? d.family.find((m) => m.id !== id)?.id : d.settings.activeMemberId },
        })),
      logIntake: (log) => update((d) => ({ ...d, intake: [...d.intake, { ...log, id: uid('n_') }] })),
      deleteIntake: (id) => update((d) => ({ ...d, intake: d.intake.filter((l) => l.id !== id) })),
      addBP: (log) => update((d) => ({ ...d, bp: [...d.bp, { ...log, id: uid('bp_') }].sort((a, b) => a.at.localeCompare(b.at)) })),
      deleteBP: (id) => update((d) => ({ ...d, bp: d.bp.filter((l) => l.id !== id) })),
      addWater: (memberId, date, ml) =>
        update((d) => {
          const ex = d.hydration.find((h) => h.memberId === memberId && h.date === date)
          const hydration = ex
            ? d.hydration.map((h) => (h === ex ? { ...h, ml: Math.max(0, h.ml + ml) } : h))
            : [...d.hydration, { memberId, date, ml: Math.max(0, ml) }]
          return { ...d, hydration }
        }),

      saveArchive: (e) => update((d) => ({ ...d, archive: d.archive.some((x) => x.id === e.id) ? d.archive.map((x) => (x.id === e.id ? e : x)) : [e, ...d.archive] })),
      deleteArchive: (id) => update((d) => ({ ...d, archive: d.archive.filter((x) => x.id !== id) })),

      resetToSample: () => setData(buildSeed()),
      clearAll: () => setData(emptyData()),
      importData: (json) => {
        const parsed = JSON.parse(json) as AppData
        if (!parsed || !Array.isArray(parsed.inventory) || !Array.isArray(parsed.recipes)) throw new Error('This file is not a 6AMBOX backup.')
        setData(migrate(parsed))
      },
    }
  }, [data, status, error, storage, update])

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore must be used inside <AppStoreProvider>')
  return s
}

/** Nutrients for one serving of a recipe scaled by servings — used when logging meals. */
export const intakeFromRecipe = (r: Recipe, servings: number) => {
  const n = recipeNutrition(r)
  return { nutrients: scale(n.totals, servings), coverage: n.coverage }
}

export const foodName = (id?: string) => getFood(id)?.name ?? id ?? ''
