import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, ChefHat, Check, Copy, Layers, Pencil, RotateCcw, Save, ShoppingBasket, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getFoodAsset } from '@/data/foodAssets'
import type { Recipe } from '@/types'
import { BOXES, BENTO_STEPS, isOverlay } from '@/data/boxes'
import { getFood } from '@/data/foods'
import { BentoBox } from '@/components/bento/BentoBox'
import { FoodThumb } from '@/components/food/FoodThumb'
import { NutritionPanel } from '@/components/food/NutritionPanel'
import { IngredientStrip, IngredientWheel, withPhoto } from '@/components/bento/IngredientBoard'
import { PortionEditor } from '@/components/bento/PortionEditor'
import { SaveMealDialog, type SaveMealValues } from '@/components/recipes/SaveMealDialog'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { EmptyState, PageHeader } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { autoPlace, useBentoBuilder } from '@/hooks/useBentoBuilder'
import { useNavigate, useRoute } from '@/hooks/useRoute'
import { useStore } from '@/store/AppStore'
import { checkNeed, toShoppingItems } from '@/utils/matching'
import { bentoToRecipe } from '@/utils/mealToRecipe'
import { placementsNutrition } from '@/utils/nutrition'
import { cx } from '@/utils/format'
import { uid } from '@/utils/id'

const NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.3 0 0 0 0 0.1 0 0 0 0 0.05 0 0 0 0.22 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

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
  const [editFor, setEditFor] = useState<string | null>(null)
  const [flyers, setFlyers] = useState<{ key: string; src: string; cover: boolean; from: DOMRect; to: DOMRect }[]>([])
  const stageRef = useRef<HTMLElement>(null)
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
      setStep(0)
    }
  }, [params, data.recipes]) // eslint-disable-line react-hooks/exhaustive-deps

  const current = BENTO_STEPS[step]
  const totals = useMemo(() => placementsNutrition(b.placements), [b.placements])
  const compLabel = (id: string) => b.labels[id] ?? b.comps.find((c) => c.id === id)?.label ?? id

  const stepFoods = useMemo(() => withPhoto(current.foods), [current])
  const editPlacement = b.placements.find((p) => p.uid === editFor)

  /** Portions of a food in the box (for the dish badge). */
  const countOf = (foodId: string) => {
    const g = b.placements.filter((p) => p.foodId === foodId).reduce((s, p) => s + p.grams, 0)
    const f = getFood(foodId)
    return g && f ? Math.max(1, Math.round(g / f.portion)) : 0
  }
  /** Picking a dish adds a portion; picking it again adds another portion to the same spot. */
  const onPick = (foodId: string, from?: HTMLElement) => {
    const f = getFood(foodId)
    const existing = b.placements.find((p) => p.foodId === foodId)
    if (existing && f) b.setGrams(existing.uid, existing.grams + f.portion)
    else b.add(foodId)
    // The dish's food flies into the well it lands in.
    const cid = existing?.compartmentId ?? autoPlace(foodId, b.comps, b.placements, b.active)
    const to = stageRef.current?.querySelector(`[data-well="${cid}"]`)?.getBoundingClientRect()
    const a = getFoodAsset(foodId, 'cooked')
    if (from && to && a && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFlyers((fs) => [...fs, { key: uid('fly'), src: a.path, cover: !a.transparent, from: from.getBoundingClientRect(), to }])
    }
  }

  const stepTag = (
    <div className="w-[228px] -rotate-2 rounded-[3px] bg-mustard px-4 pb-3 pt-2.5 text-charcoal shadow-[0_14px_24px_-12px_rgba(40,10,0,.7)]">
      <p className="font-mono text-[10px] uppercase tracking-[0.2em]">
        Step {current.n} of {String(BENTO_STEPS.length).padStart(2, '0')}
      </p>
      <p className="font-display text-[26px] font-semibold uppercase leading-[0.95] tracking-tight">{current.prompt}</p>
      <p className="mt-1 text-[11px] leading-snug text-charcoal/70">Tap a dish to add it, tap again for another portion. <span className="hidden xl:inline">Scroll to turn the board.</span><span className="xl:hidden">Swipe the shelf for more.</span></p>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" aria-label="Previous step" disabled={step === 0} onClick={() => setStep((s) => s - 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-charcoal/30 hover:bg-charcoal hover:text-paper disabled:opacity-30">
          <ArrowLeft size={15} />
        </button>
        <span className="text-[11px] font-semibold uppercase tracking-wider">{step < BENTO_STEPS.length - 1 ? `Next: ${BENTO_STEPS[step + 1].short}` : 'Ready to save'}</span>
        <button type="button" aria-label="Next step" disabled={step === BENTO_STEPS.length - 1} onClick={() => setStep((s) => s + 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-charcoal text-paper hover:bg-ink disabled:opacity-30">
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  )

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
    setStep(0)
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
        intro="Turn the board, pick a dish, and watch it land in your tray. Tap a well to choose where food goes, then fine-tune each portion — the nutrition sheet keeps count."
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

      {/* ── The stage: board · tray · nutrition ── */}
      <section
        ref={stageRef}
        className="relative overflow-hidden rounded-[32px] text-paper xl:-mx-6"
        style={{
          background:
            'radial-gradient(ellipse 60% 55% at 52% 46%, rgba(255,190,150,.20), transparent 70%), radial-gradient(ellipse at 50% 40%, #C2432C 0%, #B13722 50%, #7E2414 100%)',
        }}
      >
        <div className="pointer-events-none absolute inset-0 opacity-60 mix-blend-multiply" style={{ backgroundImage: NOISE }} />
        <div className="relative grid xl:min-h-[820px] xl:grid-cols-[236px_minmax(0,1fr)_288px]">
          {/* left — the turning ingredient board */}
          <div className="relative hidden xl:block">
            <IngredientWheel stepKey={current.id} stepIndex={step} foods={stepFoods} countOf={countOf} onPick={onPick} onRemove={b.removeFood} />
            <div className="absolute bottom-6 left-5 z-[130]">
              {stepTag}
            </div>
          </div>

          {/* centre — the tray */}
          <div className="relative min-w-0 px-4 pb-8 pt-5 sm:px-6 xl:px-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <nav aria-label="Ingredient groups" className="flex flex-wrap gap-1.5">
                {BENTO_STEPS.map((s, i) => {
                  const on = step === i
                  const done = b.placements.some((p) => s.foods.includes(p.foodId))
                  return (
                    <button
                      key={s.id}
                      onClick={() => setStep(i)}
                      aria-current={on ? 'step' : undefined}
                      className={cx('flex items-center gap-1.5 rounded-full py-1 pl-1 pr-3 text-[13px] font-medium transition', on ? 'bg-paper text-charcoal shadow-[0_6px_14px_-6px_rgba(0,0,0,.45)]' : 'bg-black/15 text-paper hover:bg-black/25')}
                    >
                      <span className={cx('flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px]', on ? 'bg-tomato text-paper' : done ? 'bg-paper/90 text-tomato' : 'bg-black/20 text-paper/80')}>
                        {done && !on ? <Check size={12} /> : s.n}
                      </span>
                      {s.short}
                    </button>
                  )
                })}
              </nav>
              <label className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-paper/75">
                Tray
                <select
                  aria-label="Tray"
                  value={b.box.id}
                  onChange={(e) => b.changeLayout(e.target.value)}
                  className="rounded-full border border-paper/30 bg-black/15 px-3 py-1 text-[13px] normal-case tracking-normal text-paper outline-none hover:bg-black/25 [&>option]:text-charcoal"
                >
                  {BOXES.map((x) => (
                    <option key={x.id} value={x.id}>{x.name}</option>
                  ))}
                </select>
              </label>
            </div>
            {b.box.layouts.length > 1 && (
              <div className="mt-2 flex flex-wrap justify-end gap-1.5">
                {b.box.layouts.map((l) => (
                  <button key={l.id} onClick={() => b.changeLayout(b.box.id, l.id)} className={cx('chip', l.id === b.layout.id ? 'border-paper bg-paper text-charcoal' : 'border-paper/30 text-paper hover:bg-black/15')}>
                    {l.name}
                  </button>
                ))}
              </div>
            )}

            {/* below xl: the dishes sit on a shelf above the tray */}
            <div className="mt-5 xl:hidden">
              <p className="mb-2 font-display text-2xl font-semibold">{current.prompt}</p>
              <IngredientStrip stepKey={current.id} stepIndex={step} foods={stepFoods} countOf={countOf} onPick={onPick} onRemove={b.removeFood} />
            </div>

            <div className="mx-auto mt-8 max-w-[700px] [perspective:1700px] xl:mt-12">
              <motion.div
                key={b.box.id + b.layout.id}
                initial={{ y: -40, opacity: 0, rotateX: 30 }}
                animate={{ y: 0, opacity: 1, rotateX: 16 }}
                transition={{ type: 'spring', damping: 18, stiffness: 120 }}
                style={{ transformOrigin: '50% 70%' }}
              >
                <BentoBox
                  box={b.box}
                  compartments={b.comps}
                  placements={b.placements}
                  labels={b.labels}
                  activeCompartment={b.active}
                  interactive
                  depth={30}
                  onCompartmentClick={(id) => b.setActive(b.active === id ? null : id)}
                  onDropFood={(foodId, cid) => b.add(foodId, cid)}
                  onMovePlacement={(u, cid) => b.move(u, cid)}
                />
              </motion.div>
            </div>

            {/* what's in the box — select a portion to fine-tune it */}
            <div className="mx-auto mt-9 max-w-[680px]">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-paper/75">In your box · {b.placements.length}</p>
                <p className="text-[11px] text-paper/65">
                  {b.active ? (
                    <>
                      Adding to <strong className="text-paper">{compLabel(b.active)}</strong> ·{' '}
                      <button className="underline" onClick={() => b.setActive(null)}>auto-place</button>
                    </>
                  ) : (
                    'Tap a well to choose where food goes'
                  )}
                </p>
              </div>
              {b.placements.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-paper/30 px-4 py-4 text-center text-sm text-paper/75">Your tray is empty — pick a base from the board to start.</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  <AnimatePresence initial={false}>
                    {b.placements.map((p) => {
                      const f = getFood(p.foodId)!
                      const on = editFor === p.uid
                      return (
                        <motion.li key={p.uid} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className={cx('flex items-center rounded-full py-1 pl-1 pr-1 text-charcoal shadow-[0_6px_14px_-8px_rgba(0,0,0,.5)] transition', on ? 'bg-mustard' : 'bg-paper')}>
                          <button
                            type="button"
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData('application/x-6ambox-placement', p.uid)}
                            onClick={() => setEditFor(on ? null : p.uid)}
                            aria-expanded={on}
                            aria-label={`Edit ${f.name}`}
                            className="flex items-center gap-1.5 pr-1"
                          >
                            <FoodThumb foodId={p.foodId} size={30} plate={false} />
                            <span className="text-[13px] font-medium">{f.name}</span>
                            <span className="font-mono text-[10px] text-muted">{Math.round(p.grams)} g</span>
                          </button>
                          <button type="button" onClick={() => { b.remove(p.uid); if (on) setEditFor(null) }} aria-label={`Remove ${f.name}`} className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-charcoal hover:text-paper">
                            <X size={13} />
                          </button>
                        </motion.li>
                      )
                    })}
                  </AnimatePresence>
                </ul>
              )}
              <AnimatePresence initial={false}>
                {editPlacement && (
                  <motion.div key="editor" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <PortionEditor
                      p={editPlacement}
                      comps={b.comps}
                      compLabel={compLabel}
                      onClose={() => setEditFor(null)}
                      setGrams={(v) => b.setGrams(editPlacement.uid, v)}
                      arrange={(patch) => b.arrange(editPlacement.uid, patch)}
                      move={(cid) => b.move(editPlacement.uid, cid)}
                      swap={(fid) => b.swap(editPlacement.uid, fid)}
                      remove={() => { b.remove(editPlacement.uid); setEditFor(null) }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="mt-8 xl:hidden">
              {stepTag}
            </div>
          </div>

          {/* right — nutrition */}
          <div className="px-4 pb-6 sm:px-6 xl:py-6 xl:pl-1 xl:pr-6">
            <div className="xl:sticky xl:top-6 xl:rotate-[0.6deg]">
              <NutritionPanel
                title="this box"
                inventory={data.inventory}
                lines={b.placements.map((p) => ({ uid: p.uid, foodId: p.foodId, grams: p.grams, where: compLabel(p.compartmentId) }))}
                footer={
                  <div className="grid grid-cols-1 gap-1.5">
                    <Button variant="primary" icon={<Save size={16} />} disabled={!b.placements.length} onClick={() => setSaveOpen(true)}>
                      {editing ? 'Update saved bento' : 'Save to my collection'}
                    </Button>
                    <Button icon={<ShoppingBasket size={15} />} disabled={!b.placements.length} onClick={addMissing} size="sm">
                      Add missing to list
                    </Button>
                    <Button icon={<ChefHat size={15} />} disabled={!b.placements.length} onClick={prepare} size="sm">
                      Pack & deduct stock
                    </Button>
                    <Button variant="ghost" icon={<RotateCcw size={15} />} disabled={!b.placements.length} onClick={() => { b.reset(); setEditFor(null) }} size="sm">
                      Reset ingredients
                    </Button>
                  </div>
                }
              />
            </div>
          </div>
        </div>
      </section>

      {/* Compartments */}
      <div className="mt-6 card p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="eyebrow">Compartments · rename or target a well</p>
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

      {createPortal(
        <AnimatePresence>
          {flyers.map((f) => {
            const size = Math.min(f.from.width, f.from.height) * 0.72
            const sx = f.from.left + f.from.width / 2 - size / 2
            const sy = f.from.top + f.from.height / 2 - size / 2
            const tx = f.to.left + f.to.width / 2 - size / 2
            const ty = f.to.top + f.to.height / 2 - size / 2
            return (
              <motion.img
                key={f.key}
                src={f.src}
                alt=""
                aria-hidden
                className="pointer-events-none fixed left-0 top-0 z-[200] drop-shadow-[0_12px_10px_rgba(30,10,0,.35)]"
                style={{ width: size, height: size, objectFit: f.cover ? 'cover' : 'contain', borderRadius: f.cover ? '50%' : 0 }}
                initial={{ x: sx, y: sy, scale: 1, opacity: 1 }}
                animate={{ x: tx, y: [sy, Math.min(sy, ty) - 90, ty], scale: [1, 1.15, 0.8], opacity: [1, 1, 0] }}
                transition={{ duration: 0.55, ease: 'easeInOut', times: [0, 0.45, 1] }}
                onAnimationComplete={() => setFlyers((fs) => fs.filter((x) => x.key !== f.key))}
              />
            )
          })}
        </AnimatePresence>,
        document.body,
      )}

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
