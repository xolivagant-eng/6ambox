import { AnimatePresence, motion } from 'framer-motion'
import { ChefHat, Coffee, Pencil, Plus, RotateCcw, Save, ShoppingBasket, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BreakfastConfig, Recipe } from '@/types'
import { BREAKFAST_BASES, SIZE_FACTOR, getBreakfastBase } from '@/data/breakfast'
import { getFood } from '@/data/foods'
import { BreakfastPreview } from '@/components/breakfast/BreakfastPreview'
import { FoodThumb } from '@/components/food/FoodThumb'
import { NutritionLabel } from '@/components/food/NutritionLabel'
import { SaveMealDialog, type SaveMealValues } from '@/components/recipes/SaveMealDialog'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Modal'
import { Badge, EmptyState, PageHeader, Stepper } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { useNavigate, useRoute } from '@/hooks/useRoute'
import { useStore } from '@/store/AppStore'
import { checkNeed, toShoppingItems } from '@/utils/matching'
import { breakfastToRecipe } from '@/utils/mealToRecipe'
import { balanceScore, sumFoods } from '@/utils/nutrition'
import { cx } from '@/utils/format'
import { uid } from '@/utils/id'

type Item = BreakfastConfig['items'][number]

const fromBase = (baseId: string): Item[] => {
  const b = getBreakfastBase(baseId)
  return [
    ...b.base.map((x) => ({ uid: uid('k'), foodId: x.foodId, grams: x.grams, role: 'base' as const })),
    ...b.defaultToppings.map((x) => ({ uid: uid('k'), foodId: x.foodId, grams: x.grams, role: 'topping' as const })),
  ]
}

export default function Breakfast() {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const nav = useNavigate()
  const { params } = useRoute()
  const [baseId, setBaseId] = useState(BREAKFAST_BASES[0].id)
  const [size, setSize] = useState<BreakfastConfig['size']>('M')
  const [items, setItems] = useState<Item[]>(() => fromBase(BREAKFAST_BASES[0].id))
  const [editing, setEditing] = useState<Recipe | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)
  const [confirmDel, setConfirmDel] = useState<Recipe | null>(null)
  const loaded = useRef<string | null>(null)

  const base = getBreakfastBase(baseId)
  const factor = SIZE_FACTOR[size]
  const scaled = useMemo(() => items.map((i) => ({ ...i, grams: Math.round(i.grams * factor) })), [items, factor])
  const n = useMemo(() => sumFoods(scaled), [scaled])
  const saved = data.recipes.filter((r) => r.origin === 'breakfast' && r.breakfast)

  const load = (r: Recipe) => {
    if (!r.breakfast) return
    setBaseId(r.breakfast.baseId)
    setSize(r.breakfast.size)
    setItems(r.breakfast.items.map((i) => ({ ...i })))
    setEditing(r)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    const id = params.get('edit')
    if (!id || loaded.current === id) return
    const r = data.recipes.find((x) => x.id === id)
    if (r?.breakfast) {
      loaded.current = id
      load(r)
    }
  }, [params, data.recipes]) // eslint-disable-line react-hooks/exhaustive-deps

  const chooseBase = (id: string) => {
    setBaseId(id)
    setItems(fromBase(id))
    setEditing(null)
  }

  const setGrams = (u: string, g: number) => setItems((s) => s.map((i) => (i.uid === u ? { ...i, grams: g } : i)))
  const remove = (u: string) => setItems((s) => s.filter((i) => i.uid !== u))
  const toggleTopping = (foodId: string) => {
    const has = items.find((i) => i.role === 'topping' && i.foodId === foodId)
    if (has) remove(has.uid)
    else setItems((s) => [...s, { uid: uid('k'), foodId, grams: getFood(foodId)!.portion, role: 'topping' }])
  }
  const addBase = (foodId: string) => {
    if (items.some((i) => i.role === 'base' && i.foodId === foodId)) return
    setItems((s) => [...s, { uid: uid('k'), foodId, grams: getFood(foodId)!.portion, role: 'base' }])
  }

  const cfg: BreakfastConfig = { baseId, size, items }

  const missing = useMemo(
    () => scaled.map((i) => ({ i, c: checkNeed(data.inventory, i.foodId, getFood(i.foodId)?.name ?? '', i.grams) })).filter((x) => x.c.status === 'missing' || x.c.status === 'partial'),
    [scaled, data.inventory],
  )

  const handleSave = (v: SaveMealValues) => {
    const r = breakfastToRecipe(cfg, v, editing ?? undefined)
    store.saveRecipe(r)
    if (v.archive)
      store.saveArchive({
        id: uid('a_'), name: r.name, date: new Date().toISOString().slice(0, 10), recipeId: r.id, artFoods: items.map((i) => i.foodId),
        ingredients: r.ingredients.map((i) => `${i.name} ${i.amount} g`), nutrients: n.totals, rating: v.rating, notes: v.notes, createdAt: new Date().toISOString(),
      })
    setEditing(r)
    setSaveOpen(false)
    toast({ tone: 'success', title: 'Breakfast saved', body: r.name, action: { label: 'Plan it', onClick: () => nav('planner', { add: r.id }) } })
  }

  const score = balanceScore(n.totals)

  return (
    <div>
      <PageHeader
        number="03"
        jp="朝ごはんメニュー"
        title={
          <>
            Breakfast <em className="font-normal italic text-olive">Builder</em>
          </>
        }
        intro="Choose from the morning menu, then edit the base, toppings and portion. The preview and nutrition panel update as you go."
      />

      {editing && (
        <div className="mb-5 flex items-center justify-between rounded-2xl border border-mustard/40 bg-mustard-soft px-4 py-2.5 text-sm">
          <span>
            <Pencil size={14} className="mr-1.5 inline" /> Editing <strong>{editing.name}</strong>
          </span>
          <button className="text-xs font-semibold underline" onClick={() => chooseBase(baseId)}>Start fresh</button>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[320px_minmax(0,1fr)_360px]">
        {/* Menu card */}
        <aside className="rounded-[26px] border border-beige bg-paper p-6 shadow-[var(--shadow-card)] lg:row-span-2">
          <div className="mb-4 text-center">
            <p className="font-jp text-sm text-muted">朝のメニュー</p>
            <p className="font-display text-3xl italic">Morning menu</p>
            <div className="mx-auto mt-2 h-px w-16 bg-tomato" />
          </div>
          <ul className="space-y-1">
            {BREAKFAST_BASES.map((b, idx) => {
              const kcal = sumFoods([...b.base, ...b.defaultToppings]).totals.kcal
              const on = b.id === baseId
              return (
                <li key={b.id}>
                  <button onClick={() => chooseBase(b.id)} className={cx('w-full rounded-xl px-3 py-2 text-left transition', on ? 'bg-charcoal text-paper' : 'hover:bg-linen')}>
                    <div className="flex items-baseline">
                      <span className={cx('mr-2 font-mono text-[10px]', on ? 'text-tomato-soft' : 'text-muted')}>{String(idx + 1).padStart(2, '0')}</span>
                      <span className="font-display text-[17px]">{b.name}</span>
                      <span className={cx('dotted-leader', on && 'border-paper/40')} />
                      <span className="font-mono text-xs">{Math.round(kcal)}</span>
                    </div>
                    <p className={cx('ml-6 font-jp text-[11px]', on ? 'text-paper/60' : 'text-muted')}>{b.jp}</p>
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="mt-4 text-center font-mono text-[10px] text-muted">kcal per regular portion · estimated</p>

          {saved.length > 0 && (
            <div className="mt-6 border-t border-dashed border-sand pt-4">
              <p className="eyebrow mb-2">My saved breakfasts</p>
              <ul className="space-y-1">
                {saved.map((r) => (
                  <li key={r.id} className="group flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-linen">
                    <button className="flex-1 truncate text-left text-sm" onClick={() => load(r)}>
                      {r.name}
                    </button>
                    <IconButton label={`Delete ${r.name}`} className="h-6 w-6 opacity-0 group-hover:opacity-100" onClick={() => setConfirmDel(r)}>
                      <Trash2 size={13} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        {/* Preview */}
        <section>
          <div className="linen-bg relative rounded-[28px] border border-beige p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Today's plate</p>
                <p className="font-display text-3xl">{base.name}</p>
                <p className="max-w-md text-sm text-ink/80">{base.blurb}</p>
              </div>
              <div className="flex rounded-full border border-sand bg-paper p-1">
                {(['S', 'M', 'L'] as const).map((s) => (
                  <button key={s} onClick={() => setSize(s)} className={cx('h-8 w-10 rounded-full font-mono text-sm', size === s ? 'bg-tomato text-paper' : 'hover:bg-linen')} aria-pressed={size === s}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <motion.div key={baseId} initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto aspect-square max-w-[440px]">
              <BreakfastPreview vessel={base.vessel} items={scaled} seed={baseId} />
            </motion.div>
            <div className="flex flex-wrap justify-center gap-2">
              <Badge tone="ink">{Math.round(n.totals.kcal)} kcal</Badge>
              <Badge>P {n.totals.protein.toFixed(0)} g</Badge>
              <Badge>Fiber {n.totals.fiber.toFixed(1)} g</Badge>
              <Badge tone={n.totals.satFat > 6 ? 'tomato' : 'olive'}>Sat. fat {n.totals.satFat.toFixed(1)} g</Badge>
              <Badge tone={score >= 70 ? 'olive' : 'mustard'}>Balance {score}</Badge>
            </div>
          </div>

          {/* Editor */}
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-3 text-xl font-semibold">Base & portions</h3>
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {items
                    .filter((i) => i.role === 'base')
                    .map((i) => {
                      const f = getFood(i.foodId)!
                      return (
                        <motion.li key={i.uid} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2">
                          <FoodThumb foodId={i.foodId} size={36} />
                          <span className="min-w-0 flex-1 truncate text-sm">{f.name}</span>
                          <Stepper size="sm" value={i.grams} step={f.step} min={f.step} onChange={(v) => setGrams(i.uid, v)} format={(v) => `${Math.round(v * factor)} g`} />
                          <IconButton label={`Remove ${f.name}`} onClick={() => remove(i.uid)}>
                            <X size={14} />
                          </IconButton>
                        </motion.li>
                      )
                    })}
                </AnimatePresence>
              </ul>
              <p className="mb-1.5 mt-4 text-xs text-muted">Add to base</p>
              <div className="flex flex-wrap gap-1.5">
                {base.baseOptions
                  .filter((id) => !items.some((i) => i.role === 'base' && i.foodId === id))
                  .map((id) => (
                    <button key={id} onClick={() => addBase(id)} className="chip border-beige bg-paper hover:bg-linen">
                      <Plus size={11} /> {getFood(id)?.name}
                    </button>
                  ))}
              </div>
            </div>
            <div className="card p-5">
              <h3 className="mb-3 text-xl font-semibold">Toppings</h3>
              <div className="flex flex-wrap gap-1.5">
                {base.toppings.map((id) => {
                  const on = items.some((i) => i.role === 'topping' && i.foodId === id)
                  return (
                    <button key={id} onClick={() => toggleTopping(id)} aria-pressed={on} className={cx('chip py-1', on ? 'border-olive bg-olive text-paper' : 'border-beige bg-paper hover:bg-linen')}>
                      <FoodThumb foodId={id} size={18} plate={false} /> {getFood(id)?.name}
                    </button>
                  )
                })}
              </div>
              <ul className="mt-4 space-y-2">
                {items
                  .filter((i) => i.role === 'topping')
                  .map((i) => {
                    const f = getFood(i.foodId)!
                    return (
                      <li key={i.uid} className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm">{f.name}</span>
                        <Stepper size="sm" value={i.grams} step={f.step} min={f.step} onChange={(v) => setGrams(i.uid, v)} format={(v) => `${Math.round(v * factor)} g`} />
                      </li>
                    )
                  })}
                {!items.some((i) => i.role === 'topping') && <li className="text-sm text-muted">No toppings — tap one above.</li>}
              </ul>
            </div>
          </div>
        </section>

        {/* Nutrition + actions */}
        <section className="space-y-4 lg:col-start-2 2xl:col-start-3 2xl:row-start-1">
          <NutritionLabel n={n.totals} partial={n.partial} grams={n.grams} title="Breakfast facts" />
          <div className="card p-4">
            <p className="eyebrow mb-2">From your kitchen</p>
            {scaled.length === 0 ? (
              <EmptyState title="Empty plate" />
            ) : missing.length === 0 ? (
              <p className="text-sm text-olive">Everything for this breakfast is in stock.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {missing.map(({ i, c }) => (
                  <li key={i.uid} className="flex justify-between">
                    <span>{getFood(i.foodId)?.name}</span>
                    <span className={c.status === 'partial' ? 'text-mustard' : 'text-tomato'}>{c.status === 'partial' ? 'running low' : 'to buy'}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="primary" className="col-span-2" icon={<Save size={16} />} disabled={!items.length} onClick={() => setSaveOpen(true)}>
                {editing ? 'Update breakfast' : 'Save breakfast'}
              </Button>
              <Button
                size="sm"
                icon={<ShoppingBasket size={14} />}
                disabled={!missing.length}
                onClick={() => {
                  const r = store.addShopping(toShoppingItems(missing.map(({ i, c }) => ({ name: getFood(i.foodId)!.name, foodId: i.foodId, grams: (c.needGrams ?? i.grams) - (c.haveGrams ?? 0), category: getFood(i.foodId)!.inventoryCategory })), 'recipe'))
                  toast({ tone: 'success', title: 'Added to shopping list', body: `${r.added} new, ${r.merged} merged` })
                }}
              >
                Add missing
              </Button>
              <Button
                size="sm"
                icon={<ChefHat size={14} />}
                disabled={!items.length}
                onClick={() => {
                  const log = store.consumeFoods(scaled.map((i) => ({ foodId: i.foodId, name: getFood(i.foodId)?.name ?? '', grams: i.grams })))
                  toast({ tone: 'success', title: 'Enjoy! Stock updated', body: `${log.filter((l) => !l.note).length} items deducted from the fridge.` })
                }}
              >
                Made it
              </Button>
              <Button size="sm" variant="ghost" className="col-span-2" icon={<RotateCcw size={14} />} onClick={() => chooseBase(baseId)}>
                Reset to menu default
              </Button>
            </div>
          </div>
          <p className="flex items-start gap-2 text-xs text-muted">
            <Coffee size={14} className="mt-0.5 shrink-0" /> Portion size scales every ingredient: S ×0.75, M ×1, L ×1.3.
          </p>
        </section>
      </div>

      <SaveMealDialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        onSave={handleSave}
        kind="breakfast"
        editing={!!editing}
        initial={editing ? { name: editing.name, notes: editing.notes ?? '', mealTypes: editing.mealTypes, rating: editing.rating ?? 0 } : { name: base.name }}
      />
      <ConfirmDialog
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        title="Delete saved breakfast?"
        message={`“${confirmDel?.name}” will be removed from your collection and meal plans.`}
        onConfirm={() => {
          if (!confirmDel) return
          store.deleteRecipe(confirmDel.id)
          if (editing?.id === confirmDel.id) setEditing(null)
        }}
      />
    </div>
  )
}
