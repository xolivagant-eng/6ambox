import { AnimatePresence } from 'framer-motion'
import { Plus, Search, Timer } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { MealSlot } from '@/types'
import { RecipeCard } from '@/components/recipes/RecipeCard'
import { RecipeDetail } from '@/components/recipes/RecipeDetail'
import { RecipeForm } from '@/components/recipes/RecipeForm'
import { FoodThumb } from '@/components/food/FoodThumb'
import { Button } from '@/components/ui/Button'
import { EmptyState, PageHeader, Tabs } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { useStore } from '@/store/AppStore'
import { useRoute } from '@/hooks/useRoute'
import { analyzeRecipe, expiringSoon } from '@/utils/matching'
import { expiryLabel } from '@/utils/date'
import { cx } from '@/utils/format'

type Filter = 'all' | 'ready' | 'few' | 'expiring' | 'fav' | 'mine'

export default function Cook() {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const { params } = useRoute()
  const [filter, setFilter] = useState<Filter>('all')
  const [meal, setMeal] = useState<MealSlot | 'any'>('any')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'match' | 'time' | 'rating'>('match')
  const [open, setOpen] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [focus, setFocus] = useState<string | null>(null)

  useEffect(() => {
    const r = params.get('recipe')
    if (r) setOpen(r)
  }, [params])

  const soon = useMemo(() => expiringSoon(data.inventory, 4), [data.inventory])
  const matches = useMemo(() => data.recipes.map((r) => analyzeRecipe(r, data.inventory)), [data.recipes, data.inventory])

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let l = matches.filter(
      (m) =>
        (meal === 'any' || m.recipe.mealTypes.includes(meal)) &&
        (!needle || m.recipe.name.toLowerCase().includes(needle) || m.recipe.ingredients.some((i) => i.name.toLowerCase().includes(needle)) || m.recipe.tags.some((t) => t.includes(needle))),
    )
    if (filter === 'ready') l = l.filter((m) => m.missing.length === 0)
    if (filter === 'few') l = l.filter((m) => m.missing.length > 0 && m.missing.length <= 2)
    if (filter === 'expiring') l = l.filter((m) => m.expiring.length > 0)
    if (filter === 'fav') l = l.filter((m) => m.recipe.favorite || (m.recipe.rating ?? 0) >= 4)
    if (filter === 'mine') l = l.filter((m) => m.recipe.origin !== 'library')
    if (focus) {
      const item = data.inventory.find((i) => i.id === focus)
      if (item) l = l.filter((m) => m.checks.some((c) => c.items.some((x) => x.id === item.id)))
    }
    const cmp = {
      match: (a: (typeof l)[0], b: (typeof l)[0]) => b.score - a.score,
      time: (a: (typeof l)[0], b: (typeof l)[0]) => a.recipe.prepMin + a.recipe.cookMin - (b.recipe.prepMin + b.recipe.cookMin),
      rating: (a: (typeof l)[0], b: (typeof l)[0]) => (b.recipe.rating ?? 0) - (a.recipe.rating ?? 0),
    }[sort]
    return [...l].sort(cmp)
  }, [matches, filter, meal, q, sort, focus, data.inventory])

  const counts = {
    ready: matches.filter((m) => m.missing.length === 0).length,
    few: matches.filter((m) => m.missing.length > 0 && m.missing.length <= 2).length,
    expiring: matches.filter((m) => m.expiring.length > 0).length,
  }

  return (
    <div>
      <PageHeader
        number="06"
        jp="今日は何を作ろう"
        title={
          <>
            What can I <em className="font-normal italic text-tomato">cook?</em>
          </>
        }
        intro="Recipes ranked by what's in your kitchen: ingredients close to expiry first, then what you already have, how little you'd need to buy, and how balanced the plate is."
        actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>Create recipe</Button>}
      />

      {/* Use-first rail */}
      <section className="mb-8 rounded-[26px] bg-charcoal p-5 text-paper sm:p-6">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-tomato-soft">Use first · 先に使う</p>
            <p className="font-display text-2xl">{soon.length ? `${soon.length} ingredients need using within 4 days` : 'Nothing is about to expire'}</p>
          </div>
          {focus && (
            <button className="text-xs text-paper/70 underline" onClick={() => setFocus(null)}>
              Clear ingredient filter
            </button>
          )}
        </div>
        <div className="scroll-thin flex gap-3 overflow-x-auto pb-1">
          {soon.map((i) => {
            const ex = expiryLabel(i.expirationDate)
            const on = focus === i.id
            return (
              <button key={i.id} onClick={() => setFocus(on ? null : i.id)} className={cx('flex shrink-0 items-center gap-3 rounded-2xl border px-3 py-2 text-left transition', on ? 'border-tomato bg-tomato' : 'border-paper/15 bg-paper/5 hover:bg-paper/10')}>
                <FoodThumb foodId={i.foodId} size={42} kind="raw" />
                <span>
                  <span className="block text-sm font-medium">{i.name}</span>
                  <span className={cx('font-mono text-[10px]', on ? 'text-paper' : ex.tone === 'urgent' || ex.tone === 'expired' ? 'text-tomato-soft' : 'text-mustard-soft')}>{ex.text}</span>
                </span>
              </button>
            )
          })}
          {!soon.length && <p className="text-sm text-paper/60">Your fridge is fresh. Showing best matches for what you have.</p>}
        </div>
      </section>

      <div className="mb-5 flex flex-col gap-3 2xl:flex-row 2xl:items-center">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All', count: matches.length },
            { value: 'ready', label: 'Ready now', count: counts.ready },
            { value: 'few', label: '1–2 to buy', count: counts.few },
            { value: 'expiring', label: 'Uses expiring', count: counts.expiring },
            { value: 'fav', label: 'Favourites' },
            { value: 'mine', label: 'My creations' },
          ]}
        />
        <div className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input pl-9" placeholder="Search recipes or ingredients" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search recipes" />
          </div>
          <select className="input w-32" value={meal} onChange={(e) => setMeal(e.target.value as MealSlot | 'any')} aria-label="Meal type">
            <option value="any">Any meal</option>
            {['breakfast', 'lunch', 'dinner', 'snack'].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select className="input w-36" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
            <option value="match">Best match</option>
            <option value="time">Quickest</option>
            <option value="rating">Top rated</option>
          </select>
        </div>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<Timer size={36} />} title="No recipes match" body="Loosen the filters, or create a recipe with what you have." action={<Button onClick={() => { setFilter('all'); setQ(''); setFocus(null); setMeal('any') }}>Reset filters</Button>} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          <AnimatePresence>
            {list.map((m, i) => (
              <RecipeCard key={m.recipe.id} m={m} rank={sort === 'match' ? i + 1 : undefined} onOpen={() => setOpen(m.recipe.id)} />
            ))}
          </AnimatePresence>
        </div>
      )}

      <RecipeDetail key={open ?? 'none'} recipeId={open} onClose={() => setOpen(null)} />
      <RecipeForm
        open={creating}
        onClose={() => setCreating(false)}
        onSave={(r) => {
          store.saveRecipe(r)
          setCreating(false)
          toast({ tone: 'success', title: 'Recipe created', body: r.name })
          setOpen(r.id)
        }}
      />
    </div>
  )
}
