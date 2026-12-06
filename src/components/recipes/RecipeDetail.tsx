import { CalendarPlus, ChefHat, Clock, Flame, Heart, Pencil, ShoppingBasket, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { MealSlot } from '@/types'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Badge, Stars, Stepper } from '@/components/ui/bits'
import { NutritionLabel } from '@/components/food/NutritionLabel'
import { FoodThumb } from '@/components/food/FoodThumb'
import { RecipeVisual } from './RecipeVisual'
import { RecipeForm } from './RecipeForm'
import { useStore } from '@/store/AppStore'
import { useToast } from '@/components/ui/Toast'
import { useNavigate } from '@/hooks/useRoute'
import { analyzeRecipe, checkIngredient, toShoppingItems } from '@/utils/matching'
import { recipeNutrition, scale } from '@/utils/nutrition'
import { getFood } from '@/data/foods'
import { prettyQty } from '@/utils/units'
import { cx } from '@/utils/format'

const STATUS = {
  have: { label: 'in kitchen', cls: 'text-olive', dot: 'bg-olive' },
  partial: { label: 'not enough', cls: 'text-mustard', dot: 'bg-mustard' },
  missing: { label: 'to buy', cls: 'text-tomato', dot: 'bg-tomato' },
  unknown: { label: 'optional', cls: 'text-muted', dot: 'bg-sand' },
}

export function RecipeDetail({ recipeId, onClose }: { recipeId: string | null; onClose: () => void }) {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const nav = useNavigate()
  const recipe = data.recipes.find((r) => r.id === recipeId) ?? null
  const [servings, setServings] = useState<number | null>(null)
  const [cookOpen, setCookOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [del, setDel] = useState(false)
  const [logFor, setLogFor] = useState<string[]>([])
  const [slot, setSlot] = useState<MealSlot>('dinner')
  const [archive, setArchive] = useState(true)

  const sv = servings ?? recipe?.servings ?? 1
  const factor = recipe ? sv / recipe.servings : 1
  const checks = useMemo(() => (recipe ? recipe.ingredients.map((i) => checkIngredient(data.inventory, i, factor)) : []), [recipe, data.inventory, factor])
  const match = useMemo(() => (recipe ? analyzeRecipe(recipe, data.inventory) : null), [recipe, data.inventory])
  const nutri = useMemo(() => (recipe ? recipeNutrition(recipe) : null), [recipe])
  const missing = checks.filter((c) => !c.ingredient.optional && (c.status === 'missing' || c.status === 'partial'))

  if (!recipe || !nutri || !match) return <Modal open={false} onClose={onClose} title=""><div /></Modal>

  const edit = () => {
    if (recipe.bento) return nav('bento', { edit: recipe.id })
    if (recipe.breakfast) return nav('breakfast', { edit: recipe.id })
    setEditOpen(true)
  }

  const addMissing = () => {
    const r = store.addShopping(
      toShoppingItems(
        missing.map((c) => ({
          name: getFood(c.ingredient.foodId)?.name ?? c.ingredient.name,
          foodId: c.ingredient.foodId,
          grams: c.needGrams !== undefined ? c.needGrams - (c.haveGrams ?? 0) : undefined,
          amount: c.ingredient.amount * factor,
          unit: c.ingredient.unit,
          category: getFood(c.ingredient.foodId)?.inventoryCategory ?? 'Pantry Essentials',
        })),
        'recipe',
      ),
    )
    toast({ tone: 'success', title: 'Shopping list updated', body: `${r.added} added, ${r.merged} merged`, action: { label: 'Open list', onClick: () => nav('grocery') } })
  }

  const cook = () => {
    const log = store.cookRecipe(recipe.id, sv, { logFor, slot, archive })
    const short = log.filter((l) => l.note)
    setCookOpen(false)
    toast({
      tone: short.length ? 'info' : 'success',
      title: `Cooked ${recipe.name}`,
      body: `${log.filter((l) => !l.note).length} stock deductions${short.length ? `; missing: ${short.map((s) => s.name).join(', ')}` : ''}${logFor.length ? ` · logged for ${logFor.length}` : ''}`,
    })
  }

  const perServing = nutri.totals
  return (
    <>
      <Modal open={!!recipeId && !editOpen} onClose={onClose} title={recipe.name} eyebrow={`${recipe.origin === 'library' ? '6AMBOX library' : recipe.origin === 'user' ? 'My recipe' : recipe.origin === 'bento' ? 'My bento' : 'My breakfast'} · ${recipe.mealTypes.join(' / ')}`} size="xl">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div>
            <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-beige">
              <RecipeVisual recipe={recipe} />
            </div>
            {!recipe.image && <p className="mt-1 text-[10px] text-muted">Illustration composed from the recipe's ingredients. Upload your own photo in Edit.</p>}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
              <Badge><Clock size={12} /> Prep {recipe.prepMin} min</Badge>
              <Badge><Flame size={12} /> Cook {recipe.cookMin} min</Badge>
              <Badge tone={recipe.difficulty === 'Easy' ? 'olive' : recipe.difficulty === 'Medium' ? 'mustard' : 'tomato'}>{recipe.difficulty}</Badge>
              <Badge><Users size={12} /> Serves {recipe.servings}</Badge>
            </div>
            {recipe.description && <p className="mt-3 text-[15px] leading-relaxed text-ink">{recipe.description}</p>}
            <div className="mt-3 flex items-center gap-4">
              <Stars value={recipe.rating ?? 0} onChange={(v) => store.rateRecipe(recipe.id, v)} size={20} label="Your rating" />
              <button onClick={() => store.toggleFavorite(recipe.id)} className={cx('flex items-center gap-1 text-sm', recipe.favorite ? 'text-tomato' : 'text-muted hover:text-tomato')}>
                <Heart size={16} className={recipe.favorite ? 'fill-tomato' : ''} /> {recipe.favorite ? 'Saved' : 'Save'}
              </button>
            </div>
            {match.reasons.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm text-olive-deep">
                {match.reasons.map((r) => <li key={r}>✓ {r}</li>)}
              </ul>
            )}
            <h3 className="mb-2 mt-6 text-xl font-semibold">Method</h3>
            <ol className="space-y-3">
              {recipe.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-charcoal font-mono text-[11px] text-paper">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            {recipe.substitutions.length > 0 && (
              <>
                <h3 className="mb-2 mt-6 text-xl font-semibold">Substitutions</h3>
                <ul className="space-y-2">
                  {recipe.substitutions.map((s, i) => (
                    <li key={i} className="rounded-xl border border-beige bg-cream/60 p-3 text-sm">
                      <span className="text-muted">Instead of</span> <strong>{s.ingredient}</strong> <span className="text-muted">→</span> <strong className="text-olive-deep">{s.swap}</strong>
                      {s.why && <p className="text-xs text-muted">{s.why}</p>}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {recipe.notes && <p className="mt-4 rounded-xl bg-mustard-soft/60 p-3 text-sm italic">{recipe.notes}</p>}
          </div>
          <div className="space-y-5">
            <div className="card p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xl font-semibold">Ingredients</h3>
                <Stepper size="sm" value={sv} min={1} max={20} onChange={setServings} format={(v) => `${v} serv.`} />
              </div>
              <div className="mb-3 flex gap-3 font-mono text-[11px]">
                <span className="text-olive">{checks.filter((c) => c.status === 'have').length} available</span>
                <span className="text-tomato">{missing.length} missing</span>
              </div>
              <ul className="divide-y divide-beige/70">
                {checks.map((c) => {
                  const st = STATUS[c.status]
                  return (
                    <li key={c.ingredient.id} className="flex items-center gap-2.5 py-2">
                      <FoodThumb foodId={c.ingredient.foodId} size={30} />
                      <span className="flex-1 text-sm">
                        {c.ingredient.name}
                        {c.ingredient.optional && <span className="text-xs text-muted"> (optional)</span>}
                      </span>
                      <span className="font-mono text-xs">{prettyQty(c.ingredient.amount * factor)} {c.ingredient.unit}</span>
                      <span className={cx('flex w-20 items-center justify-end gap-1 text-[11px]', st.cls)}>
                        <span className={cx('h-1.5 w-1.5 rounded-full', st.dot)} /> {st.label}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
            <NutritionLabel n={perServing} partial={nutri.partial} grams={nutri.grams} title="Per serving" />
            {nutri.coverage < 1 && <p className="text-xs text-muted">Nutrition covers {Math.round(nutri.coverage * 100)}% of ingredients — unlinked ingredients are not counted.</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="primary" className="col-span-2" icon={<ChefHat size={16} />} onClick={() => { setSlot(recipe.mealTypes[0] ?? 'dinner'); setCookOpen(true) }}>
                Cook this — deduct from fridge
              </Button>
              <Button size="sm" icon={<ShoppingBasket size={14} />} disabled={!missing.length} onClick={addMissing}>Add missing</Button>
              <Button size="sm" icon={<CalendarPlus size={14} />} onClick={() => nav('planner', { add: recipe.id })}>Add to plan</Button>
              <Button size="sm" icon={<Pencil size={14} />} onClick={edit}>Edit</Button>
              <Button size="sm" variant="danger" icon={<Trash2 size={14} />} onClick={() => setDel(true)}>Delete</Button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={cookOpen}
        onClose={() => setCookOpen(false)}
        title={`Cook ${recipe.name}`}
        eyebrow="Prepare"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCookOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={cook}>Cook & update stock</Button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <p>
            Deducts ingredients for <strong>{sv} serving{sv > 1 ? 's' : ''}</strong> from your inventory, using the soonest-expiring stock first.
          </p>
          {missing.length > 0 && <p className="rounded-lg bg-mustard-soft p-2 text-xs">Not fully in stock: {missing.map((m) => m.ingredient.name).join(', ')}. Available amounts will still be deducted.</p>}
          <div>
            <span className="label">Log one serving each for</span>
            <div className="flex flex-wrap gap-1.5">
              {data.family.map((m) => {
                const on = logFor.includes(m.id)
                return (
                  <button key={m.id} onClick={() => setLogFor(on ? logFor.filter((x) => x !== m.id) : [...logFor, m.id])} className={cx('chip', on ? 'border-transparent text-paper' : 'border-beige bg-paper')} style={on ? { background: m.color } : undefined}>
                    {m.name}
                  </button>
                )
              })}
            </div>
          </div>
          <label className="block">
            <span className="label">Meal</span>
            <select className="input" value={slot} onChange={(e) => setSlot(e.target.value as MealSlot)}>
              {['breakfast', 'lunch', 'dinner', 'snack'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="accent-tomato" checked={archive} onChange={(e) => setArchive(e.target.checked)} /> Add to Food Archive
          </label>
          <p className="text-xs text-muted">Logged nutrition per serving: {Math.round(scale(perServing, 1).kcal)} kcal (estimated).</p>
        </div>
      </Modal>

      <RecipeForm
        open={editOpen}
        recipe={recipe}
        onClose={() => setEditOpen(false)}
        onSave={(r) => {
          store.saveRecipe(r)
          setEditOpen(false)
          toast({ tone: 'success', title: 'Recipe saved' })
        }}
      />
      <ConfirmDialog
        open={del}
        onClose={() => setDel(false)}
        title="Delete this recipe?"
        message={`“${recipe.name}” will be removed from your collection and any meal plans.`}
        onConfirm={() => {
          store.deleteRecipe(recipe.id)
          onClose()
          toast({ tone: 'success', title: 'Recipe deleted' })
        }}
      />
    </>
  )
}
