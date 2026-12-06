import { motion } from 'framer-motion'
import { BookmarkPlus, CalendarDays, ChevronLeft, ChevronRight, Copy, History, Plus, Search, ShoppingBasket, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { MealSlot, PlanEntry, Recipe } from '@/types'
import { RecipeDetail } from '@/components/recipes/RecipeDetail'
import { FoodThumb } from '@/components/food/FoodThumb'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Badge, EmptyState, Field, PageHeader, Stepper } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { useStore } from '@/store/AppStore'
import { useNavigate, useRoute } from '@/hooks/useRoute'
import { DAY_JP, DAY_NAMES, DAY_SHORT, addDays, dayIndex, fmtDate, parseISODate, today, weekStartOf } from '@/utils/date'
import { requirementsFor, toShoppingItems } from '@/utils/matching'
import { addNutrients, recipeNutrition, ZERO } from '@/utils/nutrition'
import { cx } from '@/utils/format'
import { uid } from '@/utils/id'

const SLOTS: { id: MealSlot; label: string; jp: string }[] = [
  { id: 'breakfast', label: 'Breakfast', jp: '朝' },
  { id: 'lunch', label: 'Lunch', jp: '昼' },
  { id: 'dinner', label: 'Dinner', jp: '夜' },
  { id: 'snack', label: 'Snacks', jp: '間食' },
]

const fmtG = (g?: number) => (g === undefined ? '' : g >= 1000 ? `${(g / 1000).toFixed(1)} kg` : `${Math.round(g)} g`)

export default function Planner() {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const nav = useNavigate()
  const { params } = useRoute()
  const [week, setWeek] = useState(() => weekStartOf(today()))
  const [pending, setPending] = useState<string | null>(null)
  const [picker, setPicker] = useState<{ day: number; slot: MealSlot } | null>(null)
  const [pickQ, setPickQ] = useState('')
  const [shelfQ, setShelfQ] = useState('')
  const [dayView, setDayView] = useState<number | null>(null)
  const [detail, setDetail] = useState<string | null>(null)
  const [tplName, setTplName] = useState('')
  const [tplOpen, setTplOpen] = useState(false)
  const [clear, setClear] = useState(false)
  const [delTpl, setDelTpl] = useState<string | null>(null)

  useEffect(() => {
    const a = params.get('add')
    if (a && data.recipes.some((r) => r.id === a)) setPending(a)
  }, [params, data.recipes])

  const plan = data.plans[week]
  const entries = plan?.entries ?? []
  const recipeOf = (id: string) => data.recipes.find((r) => r.id === id)
  const thisWeek = weekStartOf(today())
  const todayIdx = week === thisWeek ? dayIndex(today()) : -1

  const place = (day: number, slot: MealSlot, recipeId: string) => {
    const r = recipeOf(recipeId)
    store.setWeekEntries(week, (es) => [...es, { id: uid('p_'), day, slot, recipeId, servings: r?.servings ?? 1 }])
  }
  const moveEntry = (id: string, day: number, slot: MealSlot) => store.setWeekEntries(week, (es) => es.map((e) => (e.id === id ? { ...e, day, slot } : e)))
  const removeEntry = (id: string) => store.setWeekEntries(week, (es) => es.filter((e) => e.id !== id))
  const setServ = (id: string, servings: number) => store.setWeekEntries(week, (es) => es.map((e) => (e.id === id ? { ...e, servings } : e)))

  const onCell = (day: number, slot: MealSlot) => {
    if (pending) {
      place(day, slot, pending)
      toast({ tone: 'success', title: `Added to ${DAY_NAMES[day]} ${slot}`, body: recipeOf(pending)?.name })
      setPending(null)
      if (params.get('add')) window.location.hash = '#/planner'
    } else setPicker({ day, slot })
  }

  const reqs = useMemo(() => requirementsFor(entries, data.recipes, data.inventory), [entries, data.recipes, data.inventory])
  const short = reqs.filter((r) => r.status !== 'have')

  const generateList = () => {
    if (!short.length) return toast({ tone: 'info', title: 'You have everything for this week' })
    const r = store.addShopping(
      toShoppingItems(
        short.map((q) => ({ name: q.name, foodId: q.foodId, grams: q.status === 'partial' ? q.shortGrams : q.needGrams, amount: q.needAmount, unit: q.unit, category: q.category })),
        'planner',
      ),
    )
    toast({ tone: 'success', title: 'Shopping list generated', body: `${r.added} new items, ${r.merged} already listed`, action: { label: 'Open Grocery Journal', onClick: () => nav('grocery') } })
  }

  const dayNutrition = (day: number) => {
    let n = { ...ZERO }
    for (const e of entries.filter((x) => x.day === day)) {
      const r = recipeOf(e.recipeId)
      if (r) n = addNutrients(n, recipeNutrition(r).totals) // one person's serving
    }
    return n
  }

  const pastWeeks = Object.values(data.plans)
    .filter((p) => p.entries.length && p.weekStart !== week)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart))

  const shelf = data.recipes.filter((r) => !shelfQ || r.name.toLowerCase().includes(shelfQ.toLowerCase()))

  const entryChip = (e: PlanEntry) => {
    const r = recipeOf(e.recipeId)
    if (!r) return null
    const foods = r.ingredients.map((i) => i.foodId).filter(Boolean) as string[]
    return (
      <div
        key={e.id}
        draggable
        onDragStart={(ev) => ev.dataTransfer.setData('application/x-6ambox-entry', e.id)}
        onClick={(ev) => {
          ev.stopPropagation()
          setDetail(r.id)
        }}
        className="group/chip relative cursor-pointer rounded-xl border border-beige bg-paper p-1.5 text-left shadow-sm hover:border-sand"
      >
        <div className="flex items-start gap-1.5">
          <FoodThumb foodId={foods[0]} size={26} />
          <p className="line-clamp-2 flex-1 text-[11.5px] font-medium leading-tight">{r.name}</p>
        </div>
        <div className="mt-1 flex items-center justify-between gap-0.5" onClick={(ev) => ev.stopPropagation()}>
          <Stepper size="sm" value={e.servings} min={1} max={12} onChange={(v) => setServ(e.id, v)} format={(v) => `×${v}`} />
          <button onClick={() => removeEntry(e.id)} aria-label={`Remove ${r.name}`} className="shrink-0 rounded-full p-0.5 text-muted hover:bg-linen hover:text-tomato">
            <X size={12} />
          </button>
        </div>
      </div>
    )
  }

  const pickList = data.recipes.filter(
    (r) => (!picker || r.mealTypes.includes(picker.slot) || pickQ) && (!pickQ || r.name.toLowerCase().includes(pickQ.toLowerCase())),
  )

  return (
    <div>
      <PageHeader
        number="07"
        jp="一週間の献立"
        title={
          <>
            Weekly <em className="font-normal italic text-olive">Planner</em>
          </>
        }
        intro="Drag recipes onto the week, or tap a slot. 6AMBOX totals what the week needs, checks it against your fridge and writes the shopping list."
        actions={
          <>
            <Button icon={<BookmarkPlus size={15} />} disabled={!entries.length} onClick={() => { setTplName(`Week of ${fmtDate(week)}`); setTplOpen(true) }}>
              Save plan
            </Button>
            <Button variant="primary" icon={<ShoppingBasket size={15} />} disabled={!entries.length} onClick={generateList}>
              Generate shopping list
            </Button>
          </>
        }
      />

      {pending && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-4 flex items-center justify-between rounded-2xl bg-charcoal px-4 py-3 text-sm text-paper">
          <span>
            Tap a slot to place <strong className="text-mustard-soft">{recipeOf(pending)?.name}</strong>
          </span>
          <button onClick={() => setPending(null)} className="text-xs underline">Cancel</button>
        </motion.div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <IconButton label="Previous week" onClick={() => setWeek(addDays(week, -7))} className="border border-beige bg-paper">
          <ChevronLeft size={16} />
        </IconButton>
        <p className="min-w-[220px] font-display text-2xl">
          {fmtDate(week, { day: 'numeric', month: 'short' })} – {fmtDate(addDays(week, 6), { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
        <IconButton label="Next week" onClick={() => setWeek(addDays(week, 7))} className="border border-beige bg-paper">
          <ChevronRight size={16} />
        </IconButton>
        {week !== thisWeek && <Button size="sm" onClick={() => setWeek(thisWeek)}>This week</Button>}
        {week < thisWeek && <Badge tone="mustard">Past week</Badge>}
        <span className="ml-auto font-mono text-xs text-muted">{entries.length} meals planned</span>
        {entries.length > 0 && (
          <Button size="sm" variant="ghost" icon={<Trash2 size={13} />} onClick={() => setClear(true)}>Clear week</Button>
        )}
      </div>

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Calendar */}
        <div className="scroll-thin overflow-x-auto rounded-[24px] border border-beige bg-paper/80 p-3">
          <div className="grid min-w-[980px] grid-cols-[84px_repeat(7,minmax(0,1fr))] gap-1.5">
            <div />
            {DAY_SHORT.map((d, i) => {
              const date = addDays(week, i)
              const n = dayNutrition(i)
              return (
                <button key={d} onClick={() => setDayView(i)} className={cx('rounded-xl px-2 py-2 text-left transition hover:bg-linen', i === todayIdx && 'bg-tomato text-paper hover:bg-tomato-deep')}>
                  <p className="flex items-baseline justify-between">
                    <span className="font-display text-lg font-semibold">{d}</span>
                    <span className={cx('font-jp text-xs', i === todayIdx ? 'text-paper/70' : 'text-muted')}>{DAY_JP[i]}</span>
                  </p>
                  <p className={cx('font-mono text-[10px]', i === todayIdx ? 'text-paper/80' : 'text-muted')}>
                    {parseISODate(date).getDate()} · {n.kcal ? `${Math.round(n.kcal)} kcal` : '—'}
                  </p>
                </button>
              )
            })}
            {SLOTS.map((s) => (
              <div key={s.id} className="contents">
                <div className="flex flex-col justify-center rounded-xl bg-linen/60 px-2 py-2">
                  <span className="text-sm font-medium">{s.label}</span>
                  <span className="font-jp text-xs text-muted">{s.jp}</span>
                </div>
                {DAY_SHORT.map((_, day) => {
                  const here = entries.filter((e) => e.day === day && e.slot === s.id)
                  return (
                    <div
                      key={day}
                      onClick={() => onCell(day, s.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        const rid = e.dataTransfer.getData('application/x-6ambox-recipe')
                        const eid = e.dataTransfer.getData('application/x-6ambox-entry')
                        if (rid) place(day, s.id, rid)
                        else if (eid) moveEntry(eid, day, s.id)
                      }}
                      className={cx(
                        'group min-h-[104px] cursor-pointer space-y-1.5 rounded-xl border border-dashed p-1.5 transition',
                        pending ? 'border-tomato/50 bg-tomato-soft/30 hover:bg-tomato-soft' : 'border-beige hover:border-sand hover:bg-cream',
                        day === todayIdx && 'bg-tomato-soft/20',
                      )}
                    >
                      {here.map((e) => entryChip(e))}
                      <div className={cx('flex items-center justify-center rounded-lg py-1 text-muted opacity-0 transition group-hover:opacity-100', !here.length && 'opacity-40')}>
                        <Plus size={14} />
                      </div>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Shelf */}
        <aside className="card flex max-h-[340px] flex-col p-4 2xl:max-h-[720px]">
          <p className="eyebrow mb-2">Recipe shelf · drag onto a day</p>
          <div className="relative mb-3">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input pl-8" value={shelfQ} onChange={(e) => setShelfQ(e.target.value)} placeholder="Search" aria-label="Search recipe shelf" />
          </div>
          <ul className="scroll-thin -mx-1 grid flex-1 content-start gap-1 overflow-y-auto px-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-1">
            {shelf.map((r) => (
              <li
                key={r.id}
                draggable
                onDragStart={(e) => e.dataTransfer.setData('application/x-6ambox-recipe', r.id)}
                className={cx('flex cursor-grab items-center gap-2 rounded-xl border px-2 py-1.5 active:cursor-grabbing', pending === r.id ? 'border-tomato bg-tomato-soft' : 'border-transparent hover:border-beige hover:bg-cream')}
              >
                <FoodThumb foodId={r.ingredients.find((i) => i.foodId)?.foodId} size={30} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{r.name}</p>
                  <p className="font-mono text-[10px] text-muted">{r.mealTypes.join(' · ')}</p>
                </div>
                <button onClick={() => setPending(pending === r.id ? null : r.id)} className="rounded-full px-2 py-0.5 text-[10px] font-semibold text-tomato hover:bg-tomato-soft">
                  {pending === r.id ? 'placing' : 'place'}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {/* Requirements + history */}
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section className="card p-5">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-2xl font-semibold">Ingredient requirements</h3>
              <p className="text-xs text-muted">Totals for every planned meal × servings, compared with your inventory.</p>
            </div>
            <div className="flex gap-2 font-mono text-xs">
              <Badge tone="olive">{reqs.length - short.length} covered</Badge>
              <Badge tone="tomato">{short.length} to buy</Badge>
            </div>
          </div>
          {reqs.length === 0 ? (
            <EmptyState icon={<CalendarDays size={32} />} title="Nothing planned this week" body="Drag a recipe from the shelf onto a day to begin." />
          ) : (
            <div className="scroll-thin max-h-[420px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-paper text-left text-[11px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="py-2 font-medium">Ingredient</th>
                    <th className="font-medium">Needed</th>
                    <th className="font-medium">In stock</th>
                    <th className="text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reqs.map((r) => (
                    <tr key={r.key} className="border-t border-beige/70">
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <FoodThumb foodId={r.foodId} size={26} />
                          <div>
                            <p>{r.name}</p>
                            <p className="text-[10px] text-muted">{r.recipes.slice(0, 2).join(', ')}{r.recipes.length > 2 ? ` +${r.recipes.length - 2}` : ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono text-xs">{r.needGrams !== undefined ? fmtG(r.needGrams) : `${Math.round(r.needAmount * 10) / 10} ${r.unit}`}</td>
                      <td className="font-mono text-xs text-muted">{r.haveGrams !== undefined ? fmtG(r.haveGrams) : r.status === 'have' ? 'yes' : '—'}</td>
                      <td className="text-right">
                        {r.status === 'have' ? <Badge tone="olive">covered</Badge> : r.status === 'partial' ? <Badge tone="mustard">short {fmtG(r.shortGrams)}</Badge> : <Badge tone="tomato">buy</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-[11px] text-muted">Weights convert pieces and volumes using typical sizes (e.g. one egg ≈ 50 g, 1 ml ≈ 1 g), so treat amounts as close estimates.</p>
        </section>

        <section className="space-y-6">
          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold">
              <Copy size={17} /> Saved plans
            </h3>
            {data.planTemplates.length === 0 ? (
              <p className="text-sm text-muted">Save a week you liked and reuse it later with one click.</p>
            ) : (
              <ul className="space-y-2">
                {data.planTemplates.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 rounded-xl border border-beige p-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.name}</p>
                      <p className="font-mono text-[10px] text-muted">{t.entries.length} meals · from {fmtDate(t.fromWeek)}</p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
                        store.setWeekEntries(week, (es) => [...es, ...t.entries.map((e) => ({ ...e, id: uid('p_') }))])
                        toast({ tone: 'success', title: `Applied “${t.name}” to this week` })
                      }}
                    >
                      Apply
                    </Button>
                    <IconButton label={`Delete ${t.name}`} onClick={() => setDelTpl(t.id)}>
                      <Trash2 size={14} />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-xl font-semibold">
              <History size={17} /> Other weeks
            </h3>
            {pastWeeks.length === 0 ? (
              <p className="text-sm text-muted">Every week you plan is kept here automatically.</p>
            ) : (
              <ul className="space-y-1">
                {pastWeeks.map((p) => (
                  <li key={p.weekStart}>
                    <button onClick={() => setWeek(p.weekStart)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-linen">
                      <span>
                        Week of {fmtDate(p.weekStart, { day: 'numeric', month: 'short', year: 'numeric' })}
                        {p.weekStart < thisWeek ? '' : ' (upcoming)'}
                      </span>
                      <span className="font-mono text-xs text-muted">{p.entries.length} meals</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Picker */}
      <Modal open={!!picker} onClose={() => { setPicker(null); setPickQ('') }} title={picker ? `${DAY_NAMES[picker.day]} · ${picker.slot}` : ''} eyebrow="Choose a recipe" size="lg">
        <div className="relative mb-3">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input autoFocus className="input pl-8" value={pickQ} onChange={(e) => setPickQ(e.target.value)} placeholder={`Search all recipes (showing ${picker?.slot} by default)`} />
        </div>
        {pickList.length === 0 ? (
          <EmptyState title="No recipes found" body="Try another search, or build something in the Bento Studio." />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {pickList.map((r: Recipe) => (
              <button
                key={r.id}
                onClick={() => {
                  if (picker) place(picker.day, picker.slot, r.id)
                  setPicker(null)
                  setPickQ('')
                }}
                className="flex items-center gap-3 rounded-xl border border-beige p-2 text-left hover:border-tomato hover:bg-cream"
              >
                <FoodThumb foodId={r.ingredients.find((i) => i.foodId)?.foodId} size={40} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{r.name}</p>
                  <p className="font-mono text-[10px] text-muted">
                    {Math.round(recipeNutrition(r).totals.kcal)} kcal/serv · serves {r.servings} · {r.prepMin + r.cookMin} min
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </Modal>

      {/* Day view */}
      <Modal open={dayView !== null} onClose={() => setDayView(null)} title={dayView !== null ? `${DAY_NAMES[dayView]}, ${fmtDate(addDays(week, dayView), { day: 'numeric', month: 'long' })}` : ''} eyebrow="Daily meals" size="md">
        {dayView !== null && (
          <div className="space-y-4">
            {SLOTS.map((s) => {
              const es = entries.filter((e) => e.day === dayView && e.slot === s.id)
              return (
                <div key={s.id}>
                  <p className="eyebrow mb-1">{s.label}</p>
                  {es.length === 0 ? (
                    <p className="text-sm text-muted">—</p>
                  ) : (
                    es.map((e) => {
                      const r = recipeOf(e.recipeId)
                      if (!r) return null
                      const n = recipeNutrition(r).totals
                      return (
                        <button key={e.id} onClick={() => setDetail(r.id)} className="flex w-full items-center justify-between rounded-lg py-1 text-left text-sm hover:bg-linen">
                          <span>{r.name} <span className="text-muted">· cooking ×{e.servings}</span></span>
                          <span className="font-mono text-xs">{Math.round(n.kcal)} kcal/serv</span>
                        </button>
                      )
                    })
                  )}
                </div>
              )
            })}
            {(() => {
              const n = dayNutrition(dayView)
              return (
                <div className="rounded-xl bg-cream p-3 font-mono text-xs">
                  <p className="mb-1 font-sans text-sm font-semibold">One person's estimated total</p>
                  <div className="grid grid-cols-3 gap-1">
                    <span>{Math.round(n.kcal)} kcal</span>
                    <span>P {n.protein.toFixed(0)} g</span>
                    <span>C {n.carbs.toFixed(0)} g</span>
                    <span>Fat {n.fat.toFixed(0)} g</span>
                    <span>Sat {n.satFat.toFixed(1)} g</span>
                    <span>Fiber {n.fiber.toFixed(1)} g</span>
                    <span className="col-span-3">Sodium {Math.round(n.sodium)} mg</span>
                  </div>
                </div>
              )
            })()}
            <Button size="sm" onClick={() => nav('nutrition')}>Log these in the Nutrition Center</Button>
          </div>
        )}
      </Modal>

      <Modal
        open={tplOpen}
        onClose={() => setTplOpen(false)}
        title="Save this week's plan"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setTplOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!tplName.trim()}
              onClick={() => {
                store.saveTemplate(tplName.trim(), week)
                setTplOpen(false)
                toast({ tone: 'success', title: 'Plan saved', body: tplName })
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <Field label="Plan name">
          <input className="input" autoFocus value={tplName} onChange={(e) => setTplName(e.target.value.slice(0, 50))} />
        </Field>
      </Modal>

      <ConfirmDialog open={clear} onClose={() => setClear(false)} title="Clear this week?" message="All planned meals for this week will be removed." confirmLabel="Clear week" onConfirm={() => store.setWeekEntries(week, () => [])} />
      <ConfirmDialog open={!!delTpl} onClose={() => setDelTpl(null)} title="Delete saved plan?" message="The template is removed. Weeks already planned are not changed." onConfirm={() => delTpl && store.deleteTemplate(delTpl)} />
      <RecipeDetail key={detail ?? 'none'} recipeId={detail} onClose={() => setDetail(null)} />
    </div>
  )
}

