import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BringToFront, Check, ChefHat, Copy, GripVertical, Layers, Minus, Move, Pencil, Plus, RefreshCw, RotateCcw, Save, SendToBack, ShoppingBasket, Shuffle, Trash2, X } from 'lucide-react'
import { getFoodAsset } from '@/data/foodAssets'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Recipe } from '@/types'
import { BOXES, BENTO_STEPS, isOverlay } from '@/data/boxes'
import { FOODS, getFood } from '@/data/foods'
import { BentoBox } from '@/components/bento/BentoBox'
import { FoodThumb } from '@/components/food/FoodThumb'
import { NutritionPanel } from '@/components/food/NutritionPanel'
import { SaveMealDialog, type SaveMealValues } from '@/components/recipes/SaveMealDialog'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Badge, EmptyState, PageHeader, Stepper } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { useBentoBuilder } from '@/hooks/useBentoBuilder'
import { useNavigate, useRoute } from '@/hooks/useRoute'
import { useStore } from '@/store/AppStore'
import { checkNeed, toShoppingItems } from '@/utils/matching'
import { bentoToRecipe } from '@/utils/mealToRecipe'
import { placementsNutrition } from '@/utils/nutrition'
import { gramsLabel } from '@/utils/units'
import { cx } from '@/utils/format'
import { uid } from '@/utils/id'

export default function BentoStudio() {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const nav = useNavigate()
  const { params } = useRoute()
  const b = useBentoBuilder()
  const [step, setStep] = useState(0)
  const [editing, setEditing] = useState<Recipe | null>(null)
  const [saveOpen, setSaveOpen] = useState(false)
  const [shelfOpen, setShelfOpen] = useState(false)
  const [swapFor, setSwapFor] = useState<string | null>(null)
  const [arrangeFor, setArrangeFor] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState<Recipe | null>(null)
  const loadedParam = useRef<string | null>(null)

  const saved = data.recipes.filter((r) => r.origin === 'bento' && r.bento)

  // Deep link: #/bento?edit=<recipeId>
  useEffect(() => {
    const id = params.get('edit')
    if (!id || loadedParam.current === id) return
    const r = data.recipes.find((x) => x.id === id && x.bento)
    if (r?.bento) {
      loadedParam.current = id
      b.load(r.bento)
      setEditing(r)
      setStep(1)
    }
  }, [params, data.recipes]) // eslint-disable-line react-hooks/exhaustive-deps

  const current = BENTO_STEPS[step]
  const totals = useMemo(() => placementsNutrition(b.placements), [b.placements])
  const compLabel = (id: string) => b.labels[id] ?? b.comps.find((c) => c.id === id)?.label ?? id

  const countOf = (foodId: string) => b.placements.filter((p) => p.foodId === foodId).length
  const onCard = (foodId: string) => {
    if (countOf(foodId)) {
      b.removeFood(foodId)
    } else {
      b.add(foodId)
    }
  }

  const missingLines = useMemo(() => {
    const byFood = new Map<string, number>()
    for (const p of b.placements) byFood.set(p.foodId, (byFood.get(p.foodId) ?? 0) + p.grams)
    return [...byFood.entries()]
      .map(([foodId, grams]) => ({ foodId, grams, check: checkNeed(data.inventory, foodId, getFood(foodId)?.name ?? '', grams) }))
      .filter((x) => x.check.status === 'missing' || x.check.status === 'partial')
  }, [b.placements, data.inventory])

  const addMissing = () => {
    if (!missingLines.length) return toast({ tone: 'info', title: 'Nothing to buy', body: 'Everything in this box is already in your kitchen.' })
    const res = store.addShopping(
      toShoppingItems(
        missingLines.map((m) => {
          const f = getFood(m.foodId)!
          const short = m.check.status === 'partial' ? (m.check.needGrams ?? m.grams) - (m.check.haveGrams ?? 0) : m.check.needGrams ?? m.grams
          return { name: f.name, foodId: m.foodId, grams: short, category: f.inventoryCategory }
        }),
        'bento',
      ),
    )
    toast({ tone: 'success', title: `Shopping list updated`, body: `${res.added} added, ${res.merged} already listed.`, action: { label: 'Open Grocery Journal', onClick: () => nav('grocery') } })
  }

  const handleSave = (v: SaveMealValues) => {
    const recipe = bentoToRecipe(b.config, v, editing ?? undefined)
    store.saveRecipe(recipe)
    if (v.archive) {
      store.saveArchive({
        id: uid('a_'),
        name: recipe.name,
        date: new Date().toISOString().slice(0, 10),
        recipeId: recipe.id,
        artFoods: b.placements.map((p) => p.foodId),
        ingredients: recipe.ingredients.map((i) => `${i.name} ${i.amount} g`),
        nutrients: totals.totals,
        rating: v.rating,
        notes: v.notes,
        createdAt: new Date().toISOString(),
      })
    }
    setEditing(recipe)
    setSaveOpen(false)
    toast({ tone: 'success', title: editing && !v.asNew ? 'Bento updated' : 'Saved to your collection', body: recipe.name, action: { label: 'Plan it this week', onClick: () => nav('planner', { add: recipe.id }) } })
  }

  const prepare = () => {
    const log = store.consumeFoods(b.placements.map((p) => ({ foodId: p.foodId, name: getFood(p.foodId)?.name ?? '', grams: p.grams })))
    const short = log.filter((l) => l.note)
    toast({
      tone: short.length ? 'info' : 'success',
      title: 'Packed! Fridge updated',
      body: short.length ? `Not in stock: ${short.map((s) => s.name).join(', ')}` : `${log.length} ingredient deductions made.`,
    })
  }

  const loadSaved = (r: Recipe) => {
    if (!r.bento) return
    b.load(r.bento)
    setEditing(r)
    setShelfOpen(false)
    setStep(1)
    toast({ tone: 'info', title: `Editing “${r.name}”` })
  }

  const newBox = () => {
    b.reset()
    setEditing(null)
    setStep(0)
    loadedParam.current = null
    if (params.get('edit')) window.location.hash = '#/bento'
  }

  return (
    <div>
      <PageHeader
        number="02"
        jp="弁当スタジオ"
        title={
          <>
            Bento <em className="font-normal italic text-tomato">Studio</em>
          </>
        }
        intro="Pick a box, fill each well, and watch your lunch come together. Click a well to target it, drag food between wells, and save the box to your collection."
        actions={
          <>
            <Button icon={<Layers size={16} />} onClick={() => setShelfOpen(true)}>
              Saved boxes <span className="font-mono text-xs text-muted">{saved.length}</span>
            </Button>
            <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={newBox}>New box</Button>
          </>
        }
      />

      {editing && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-mustard/40 bg-mustard-soft px-4 py-2.5 text-sm">
          <span>
            <Pencil size={14} className="mr-1.5 inline" /> Editing <strong>{editing.name}</strong> — changes are saved when you press “Update”.
          </span>
          <button className="text-xs font-semibold underline" onClick={newBox}>Stop editing</button>
        </div>
      )}

      {/* Step rail */}
      <ol className="scroll-thin mb-6 flex gap-2 overflow-x-auto pb-1">
        {BENTO_STEPS.map((s, i) => {
          const done = i === 0 ? true : b.placements.some((p) => s.foods.includes(p.foodId))
          const on = step === i
          return (
            <li key={s.id} className="shrink-0">
              <button
                onClick={() => setStep(i)}
                className={cx(
                  'group flex items-center gap-2.5 rounded-full border py-1.5 pl-1.5 pr-4 text-left transition',
                  on ? 'border-charcoal bg-charcoal text-paper' : 'border-beige bg-paper hover:border-sand',
                )}
              >
                <span className={cx('flex h-7 w-7 items-center justify-center rounded-full font-mono text-[11px]', on ? 'bg-tomato text-paper' : done ? 'bg-olive text-paper' : 'bg-linen text-muted')}>
                  {done && !on ? <Check size={14} /> : s.n}
                </span>
                <span className="text-sm font-medium">{s.title}</span>
                <span className={cx('font-jp text-xs', on ? 'text-paper/60' : 'text-muted')}>{s.jp}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* ── Stage ── */}
        <section className="min-w-0 xl:sticky xl:top-6 xl:self-start">
          <div className="linen-bg relative overflow-hidden rounded-[28px] border border-beige px-5 pb-8 pt-6 sm:px-10">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="eyebrow">Live preview</p>
                <p className="font-display text-2xl">
                  {b.box.name} <span className="font-jp text-base text-muted">{b.box.jp}</span>
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {b.box.layouts.map((l) => (
                  <button key={l.id} onClick={() => b.changeLayout(b.box.id, l.id)} className={cx('chip', l.id === b.layout.id ? 'border-charcoal bg-charcoal text-paper' : 'border-sand bg-paper/80 text-ink hover:bg-paper')}>
                    {l.name}
                  </button>
                ))}
              </div>
            </div>
            <motion.div key={b.box.id + b.layout.id} initial={{ y: -30, opacity: 0, rotate: -2 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ type: 'spring', damping: 16, stiffness: 140 }} className="mx-auto max-w-[620px]">
              <BentoBox
                box={b.box}
                compartments={b.comps}
                placements={b.placements}
                labels={b.labels}
                activeCompartment={b.active}
                interactive
                onCompartmentClick={(id) => b.setActive(b.active === id ? null : id)}
                onDropFood={(foodId, cid) => b.add(foodId, cid)}
                onMovePlacement={(u, cid) => b.move(u, cid)}
              />
            </motion.div>
            <div className="mx-auto mt-7 grid max-w-[620px] grid-cols-5 overflow-hidden rounded-2xl border border-beige bg-paper/85 text-center" aria-live="polite" aria-label="Nutrition of this box">
              {[
                { k: 'kcal', label: 'Energy', v: String(Math.round(totals.totals.kcal)), u: 'kcal' },
                { k: 'protein', label: 'Protein', v: totals.totals.protein.toFixed(0), u: 'g' },
                { k: 'carbs', label: 'Carbs', v: totals.totals.carbs.toFixed(0), u: 'g' },
                { k: 'fat', label: 'Fat', v: totals.totals.fat.toFixed(0), u: 'g' },
                { k: 'fiber', label: 'Fiber', v: totals.totals.fiber.toFixed(1), u: 'g' },
              ].map((m, i) => (
                <div key={m.k} className={cx('px-1 py-2.5 sm:py-3', i > 0 && 'border-l border-beige', i === 0 && 'bg-charcoal text-paper')}>
                  <motion.p key={m.v} initial={{ opacity: 0.3, y: -3 }} animate={{ opacity: 1, y: 0 }} className="font-display text-lg leading-none tabular-nums sm:text-2xl" data-testid={`stage-${m.k}`}>
                    {m.v}
                    <span className={cx('ml-0.5 font-sans text-[10px] sm:text-xs', i === 0 ? 'text-paper/70' : 'text-muted')}>{m.u}</span>
                  </motion.p>
                  <p className={cx('mt-1 text-[10px] uppercase tracking-wider sm:text-[11px]', i === 0 ? 'text-paper/70' : 'text-muted')}>{m.label}</p>
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-[10px] text-muted">Estimated from USDA reference values · updates as you build</p>
          </div>

          {/* Compartment controls */}
          <div className="mt-4 card p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="eyebrow">Compartments · click to target</p>
              {b.active && (
                <button onClick={() => b.setActive(null)} className="text-xs text-muted hover:text-charcoal">
                  Auto-place instead
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {b.comps.map((c) => {
                const g = b.placements.filter((p) => p.compartmentId === c.id && !isOverlay(getFood(p.foodId)?.group ?? 'carb')).reduce((s, p) => s + p.grams, 0)
                const pct = Math.min(130, Math.round((g / c.capacity) * 100))
                const on = b.active === c.id
                return (
                  <div key={c.id} className={cx('rounded-xl border p-2 transition', on ? 'border-tomato bg-tomato-soft/50' : 'border-beige')}>
                    <div className="flex items-center gap-1">
                      <input
                        aria-label={`Rename ${c.label}`}
                        value={b.labels[c.id] ?? c.label}
                        onChange={(e) => b.setLabels({ ...b.labels, [c.id]: e.target.value.slice(0, 20) })}
                        className="w-full min-w-0 bg-transparent text-sm font-medium outline-none focus:underline"
                      />
                      <button onClick={() => b.setActive(on ? null : c.id)} className={cx('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold', on ? 'bg-tomato text-paper' : 'bg-linen text-ink hover:bg-beige')}>
                        {on ? 'Target' : 'Select'}
                      </button>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-linen">
                      <div className={cx('h-full rounded-full transition-all', pct > 110 ? 'bg-tomato' : pct > 70 ? 'bg-olive' : 'bg-mustard')} style={{ width: `${Math.min(100, pct)}%` }} />
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-muted">
                      {Math.round(g)} / {c.capacity} g {pct > 110 && '· overfull'}
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ── Picker + receipt ── */}
        <section className="min-w-0">
          <AnimatePresence mode="wait">
            <motion.div key={current.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.22 }}>
              <div className="mb-4 flex items-end justify-between">
                <div>
                  <p className="font-mono text-xs text-tomato">STEP {current.n}</p>
                  <h2 className="text-3xl font-semibold">
                    {current.title} <span className="font-jp text-lg font-normal text-muted">{current.jp}</span>
                  </h2>
                </div>
                <div className="flex gap-1">
                  <IconButton label="Previous step" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
                    <ArrowLeft size={18} />
                  </IconButton>
                  <IconButton label="Next step" disabled={step === BENTO_STEPS.length - 1} onClick={() => setStep((s) => s + 1)}>
                    <ArrowRight size={18} />
                  </IconButton>
                </div>
              </div>

              {current.id === 'box' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {BOXES.map((box) => {
                    const on = box.id === b.box.id
                    return (
                      <button
                        key={box.id}
                        onClick={() => {
                          b.changeLayout(box.id)
                          setTimeout(() => setStep(1), 250)
                        }}
                        className={cx('group rounded-2xl border p-4 text-left transition', on ? 'border-charcoal bg-paper shadow-[var(--shadow-lift)]' : 'border-beige bg-paper/70 hover:-translate-y-0.5 hover:bg-paper hover:shadow-[var(--shadow-card)]')}
                      >
                        <div className="pointer-events-none mb-3 px-3 pt-2">
                          <BentoBox box={box} compartments={box.layouts[0].compartments} placements={[]} showLabels={false} />
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="font-display text-lg font-semibold">{box.name}</p>
                          {on && <Badge tone="ink">Selected</Badge>}
                        </div>
                        <p className="font-jp text-xs text-muted">{box.jp}</p>
                        <p className="mt-1 text-xs leading-relaxed text-ink/80">{box.tagline}</p>
                        <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-muted">
                          {box.layouts.map((l) => `${l.compartments.length} wells`).join(' / ')}
                        </p>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-3 2xl:grid-cols-4">
                  {current.foods.map((fid) => {
                    const f = getFood(fid)!
                    const n = countOf(fid)
                    const check = checkNeed(data.inventory, fid, f.name, f.portion)
                    return (
                      <button
                        key={fid}
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('application/x-6ambox-food', fid)}
                        onClick={() => onCard(fid)}
                        aria-pressed={n > 0}
                        className={cx('relative flex flex-col items-center rounded-2xl border px-2 pb-3 pt-2 text-center transition active:scale-95', n ? 'border-tomato bg-paper shadow-[var(--shadow-lift)]' : 'border-beige bg-paper/70 hover:border-sand hover:bg-paper')}
                      >
                        <AnimatePresence>
                          {n > 0 && (
                            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-tomato text-paper">
                              <Check size={14} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                        <motion.div animate={n ? { rotate: [0, -8, 6, 0], scale: [1, 1.08, 1] } : {}} transition={{ duration: 0.45 }}>
                          <FoodThumb foodId={fid} size={88} />
                        </motion.div>
                        <span className="mt-1 text-sm font-medium leading-tight">{f.name}</span>
                        <span className="mt-0.5 font-mono text-[10px] text-muted">
                          {gramsLabel(f.portion, f)} · {Math.round((f.per100g.kcal * f.portion) / 100)} kcal
                        </span>
                        <span className={cx('mt-1.5 inline-flex items-center gap-1 text-[10px]', check.status === 'have' ? 'text-olive' : check.status === 'partial' ? 'text-mustard' : 'text-muted')}>
                          <span className={cx('h-1.5 w-1.5 rounded-full', check.status === 'have' ? 'bg-olive' : check.status === 'partial' ? 'bg-mustard' : 'bg-sand')} />
                          {check.status === 'have' ? 'In your fridge' : check.status === 'partial' ? 'Running low' : 'Not in stock'}
                        </span>
                        {f.source.kind === 'composite' && <span className="mt-0.5 text-[9px] text-muted">composite estimate</span>}
                      </button>
                    )
                  })}
                </div>
              )}
              {current.id === 'top' && <p className="mt-3 text-xs text-muted">Sauces & toppings sit on top of a well. Target a well first to choose where they go.</p>}
            </motion.div>
          </AnimatePresence>

          {/* In the box */}
          <div className="mt-8">
            <div className="mb-3 flex items-end justify-between">
              <h3 className="text-xl font-semibold">In the box</h3>
              <span className="font-mono text-xs text-muted">{b.placements.length} items · drag ⠿ onto a well to move</span>
            </div>
            {b.placements.length === 0 ? (
              <EmptyState title="Your box is empty" body="Choose a carbohydrate to start — it will slide into the biggest well." />
            ) : (
              <ul className="space-y-2">
                <AnimatePresence initial={false}>
                  {b.placements.map((p) => {
                    const f = getFood(p.foodId)!
                    const stepFoods = BENTO_STEPS.find((s) => s.foods.includes(p.foodId))?.foods ?? FOODS.filter((x) => x.group === f.group).map((x) => x.id)
                    return (
                      <motion.li
                        key={p.uid}
                        layout
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="card flex items-center gap-2 p-2.5 pr-2 sm:gap-3"
                      >
                        <span
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('application/x-6ambox-placement', p.uid)}
                          className="cursor-grab text-sand active:cursor-grabbing"
                          title="Drag onto a compartment"
                        >
                          <GripVertical size={16} />
                        </span>
                        <FoodThumb foodId={p.foodId} size={44} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{f.name}</p>
                          <select
                            value={p.compartmentId}
                            onChange={(e) => b.move(p.uid, e.target.value)}
                            className="mt-0.5 rounded-md bg-transparent font-mono text-[11px] text-muted hover:text-charcoal"
                            aria-label={`Compartment for ${f.name}`}
                          >
                            {b.comps.map((c) => (
                              <option key={c.id} value={c.id}>
                                {isOverlay(f.group) ? 'on ' : 'in '}
                                {compLabel(c.id)}
                              </option>
                            ))}
                          </select>
                        </div>
                        <Stepper size="sm" value={p.grams} step={f.step} min={f.step} max={1000} onChange={(v) => b.setGrams(p.uid, v)} format={(v) => `${Math.round(v)} g`} />
                        <span className="hidden w-14 text-right font-mono text-[11px] text-muted sm:inline">{Math.round((f.per100g.kcal * p.grams) / 100)} kcal</span>
                        {getFoodAsset(p.foodId, 'cooked') && (
                          <div className="relative">
                            <IconButton label={`Arrange ${f.name}`} onClick={() => { setArrangeFor(arrangeFor === p.uid ? null : p.uid); setSwapFor(null) }}>
                              <Move size={15} />
                            </IconButton>
                            <AnimatePresence>
                              {arrangeFor === p.uid && (
                                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 z-30 mt-1 w-60 rounded-xl border border-beige bg-paper p-2.5 shadow-[var(--shadow-lift)]">
                                  <p className="mb-2 text-[10px] uppercase tracking-wider text-muted">Arrange {f.name.toLowerCase()}</p>
                                  {(() => {
                                    const a = p.arrange ?? {}
                                    const nudge = (k: 'dx' | 'dy', d: number) => b.arrange(p.uid, { [k]: Math.max(-0.3, Math.min(0.3, +((a[k] ?? 0) + d).toFixed(2))) })
                                    const btn = 'flex h-8 items-center justify-center gap-1 rounded-lg border border-beige bg-paper text-xs hover:border-sand hover:bg-linen'
                                    return (
                                      <div className="space-y-2">
                                        <button type="button" className={`${btn} w-full`} onClick={() => b.arrange(p.uid, { seed: (a.seed ?? 0) + 1 })}><Shuffle size={13} /> Re-arrange naturally</button>
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                          <span className="text-muted">Piece size</span>
                                          <div className="flex items-center gap-1">
                                            <button type="button" aria-label="Smaller pieces" className={`${btn} w-8`} onClick={() => b.arrange(p.uid, { scale: Math.max(0.6, +((a.scale ?? 1) - 0.1).toFixed(2)) })}><Minus size={13} /></button>
                                            <span className="w-10 text-center font-mono">{Math.round((a.scale ?? 1) * 100)}%</span>
                                            <button type="button" aria-label="Bigger pieces" className={`${btn} w-8`} onClick={() => b.arrange(p.uid, { scale: Math.min(1.6, +((a.scale ?? 1) + 0.1).toFixed(2)) })}><Plus size={13} /></button>
                                          </div>
                                        </div>
                                        <div className="flex items-center justify-between gap-2 text-xs">
                                          <span className="text-muted">Nudge</span>
                                          <div className="grid grid-cols-4 gap-1">
                                            <button type="button" aria-label="Nudge left" className={`${btn} w-8`} onClick={() => nudge('dx', -0.05)}><ArrowLeft size={13} /></button>
                                            <button type="button" aria-label="Nudge up" className={`${btn} w-8`} onClick={() => nudge('dy', -0.05)}><ArrowUp size={13} /></button>
                                            <button type="button" aria-label="Nudge down" className={`${btn} w-8`} onClick={() => nudge('dy', 0.05)}><ArrowDown size={13} /></button>
                                            <button type="button" aria-label="Nudge right" className={`${btn} w-8`} onClick={() => nudge('dx', 0.05)}><ArrowRight size={13} /></button>
                                          </div>
                                        </div>
                                        <div className="grid grid-cols-2 gap-1">
                                          <button type="button" className={btn} onClick={() => b.arrange(p.uid, { z: (a.z ?? 0) + 1 })}><BringToFront size={13} /> Forward</button>
                                          <button type="button" className={btn} onClick={() => b.arrange(p.uid, { z: (a.z ?? 0) - 1 })}><SendToBack size={13} /> Back</button>
                                        </div>
                                        <button type="button" className="w-full text-center text-[11px] text-muted underline decoration-dotted hover:text-tomato disabled:opacity-40" disabled={!p.arrange} onClick={() => b.arrange(p.uid, null)}>Reset arrangement</button>
                                      </div>
                                    )
                                  })()}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )}
                        <div className="relative">
                          <IconButton label={`Swap ${f.name}`} onClick={() => { setSwapFor(swapFor === p.uid ? null : p.uid); setArrangeFor(null) }}>
                            <RefreshCw size={15} />
                          </IconButton>
                          <AnimatePresence>
                            {swapFor === p.uid && (
                              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute right-0 z-30 mt-1 w-56 rounded-xl border border-beige bg-paper p-1.5 shadow-[var(--shadow-lift)]">
                                <p className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted">Replace with…</p>
                                {stepFoods
                                  .filter((x) => x !== p.foodId)
                                  .map((x) => (
                                    <button
                                      key={x}
                                      onClick={() => {
                                        b.swap(p.uid, x)
                                        setSwapFor(null)
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-linen"
                                    >
                                      <FoodThumb foodId={x} size={24} plate={false} /> {getFood(x)?.name}
                                    </button>
                                  ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                        <IconButton label={`Remove ${f.name}`} onClick={() => b.remove(p.uid)}>
                          <X size={16} />
                        </IconButton>
                      </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
            )}
          </div>

          {/* Nutrition */}
          <div className="mt-8">
            <NutritionPanel
              title="this box"
              inventory={data.inventory}
              lines={b.placements.map((p) => ({ uid: p.uid, foodId: p.foodId, grams: p.grams, where: compLabel(p.compartmentId) }))}
              footer={
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="primary" icon={<Save size={16} />} disabled={!b.placements.length} onClick={() => setSaveOpen(true)} className="col-span-2">
                    {editing ? 'Update saved bento' : 'Save to my collection'}
                  </Button>
                  <Button icon={<ShoppingBasket size={15} />} disabled={!b.placements.length} onClick={addMissing} size="sm">
                    Add missing to list
                  </Button>
                  <Button icon={<ChefHat size={15} />} disabled={!b.placements.length} onClick={prepare} size="sm">
                    Pack & deduct stock
                  </Button>
                  <Button variant="ghost" icon={<RotateCcw size={15} />} disabled={!b.placements.length} onClick={b.reset} size="sm" className="col-span-2">
                    Reset ingredients
                  </Button>
                </div>
              }
            />
          </div>
        </section>
      </div>

      <SaveMealDialog
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        onSave={handleSave}
        kind="bento"
        editing={!!editing}
        initial={editing ? { name: editing.name, notes: editing.notes ?? '', mealTypes: editing.mealTypes, rating: editing.rating ?? 0 } : {}}
      />

      <Modal open={shelfOpen} onClose={() => setShelfOpen(false)} title="My saved boxes" eyebrow="Collection · 保存した弁当" size="xl">
        {saved.length === 0 ? (
          <EmptyState title="No saved bento yet" body="Build a box and press “Save to my collection”." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {saved.map((r) => {
              const box = BOXES.find((x) => x.id === r.bento!.boxId) ?? BOXES[0]
              const layout = box.layouts.find((l) => l.id === r.bento!.layoutId) ?? box.layouts[0]
              const kcal = placementsNutrition(r.bento!.placements).totals.kcal
              return (
                <div key={r.id} className="card p-4">
                  <div className="linen-bg mb-3 rounded-xl p-4">
                    <BentoBox box={box} compartments={layout.compartments} placements={r.bento!.placements} labels={r.bento!.compartmentLabels} showLabels={false} />
                  </div>
                  <p className="font-display text-lg font-semibold leading-tight">{r.name}</p>
                  <p className="font-mono text-[11px] text-muted">
                    {box.name} · {Math.round(kcal)} kcal · {new Date(r.updatedAt).toLocaleDateString()}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Button size="sm" variant="ink" icon={<Pencil size={13} />} onClick={() => loadSaved(r)}>Edit</Button>
                    <Button
                      size="sm"
                      icon={<Copy size={13} />}
                      onClick={() => {
                        store.saveRecipe({ ...r, id: uid('r_'), name: `${r.name} (copy)`, createdAt: new Date().toISOString() })
                        toast({ tone: 'success', title: 'Duplicated' })
                      }}
                    >
                      Duplicate
                    </Button>
                    <Button size="sm" variant="danger" icon={<Trash2 size={13} />} onClick={() => setConfirmDel(r)}>
                      Delete
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        title="Delete saved bento?"
        message={`“${confirmDel?.name}” will be removed from your collection and from any meal plans.`}
        onConfirm={() => {
          if (!confirmDel) return
          store.deleteRecipe(confirmDel.id)
          if (editing?.id === confirmDel.id) setEditing(null)
          toast({ tone: 'success', title: 'Deleted' })
        }}
      />
    </div>
  )
}
