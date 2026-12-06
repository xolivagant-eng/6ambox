import { motion } from 'framer-motion'
import { ArrowRight, Coffee, Refrigerator, ShoppingBasket, Sparkles, Utensils } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'
import { BentoBox } from '@/components/bento/BentoBox'
import { FoodThumb } from '@/components/food/FoodThumb'
import { RecipeVisual } from '@/components/recipes/RecipeVisual'
import { RecipeDetail } from '@/components/recipes/RecipeDetail'
import { Button } from '@/components/ui/Button'
import { Badge, Meter, SectionTitle } from '@/components/ui/bits'
import { getBox } from '@/data/boxes'
import { useNavigate } from '@/hooks/useRoute'
import { useStore } from '@/store/AppStore'
import { DAY_JP, DAY_SHORT, addDays, dayIndex, expiryLabel, fmtDate, today, weekStartOf } from '@/utils/date'
import { analyzeRecipe, expiringSoon, isLowStock } from '@/utils/matching'
import { addNutrients, recipeNutrition, targetStatus, ZERO } from '@/utils/nutrition'
import { cx, fmtMoney } from '@/utils/format'
import type { BentoPlacement, Recipe } from '@/types'

const HERO: BentoPlacement[] = [
  { uid: 'h1', foodId: 'rice-white', grams: 180, compartmentId: 'rice' },
  { uid: 'h2', foodId: 'salmon', grams: 120, compartmentId: 'main' },
  { uid: 'h3', foodId: 'egg', grams: 50, compartmentId: 'main' },
  { uid: 'h4', foodId: 'broccoli', grams: 80, compartmentId: 'okazu' },
  { uid: 'h5', foodId: 'carrot', grams: 50, compartmentId: 'okazu' },
  { uid: 'h6', foodId: 'kiwi', grams: 70, compartmentId: 'fruit' },
  { uid: 'h7', foodId: 'grapes', grams: 60, compartmentId: 'fruit' },
  { uid: 'h8', foodId: 'sesame-seeds', grams: 4, compartmentId: 'rice' },
]

function greeting() {
  const h = new Date().getHours()
  return h < 5 ? 'Late night in the kitchen' : h < 11 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function MealSlotCard({ label, jp, recipe, onOpen, cta, icon }: { label: string; jp: string; recipe?: Recipe; onOpen: () => void; cta: { text: string; href: string }; icon: React.ReactNode }) {
  return (
    <div className="card flex overflow-hidden">
      <div className="w-[42%] shrink-0 bg-linen">{recipe ? <RecipeVisual recipe={recipe} /> : <div className="flex h-full items-center justify-center text-sand">{icon}</div>}</div>
      <div className="flex flex-1 flex-col p-4">
        <p className="eyebrow">
          {label} <span className="font-jp normal-case tracking-normal">{jp}</span>
        </p>
        {recipe ? (
          <>
            <button onClick={onOpen} className="mt-1 text-left font-display text-xl font-semibold leading-tight hover:text-tomato">{recipe.name}</button>
            <p className="mt-1 font-mono text-[11px] text-muted">{Math.round(recipe.prepMin + recipe.cookMin)} min · {Math.round(recipe.servings && recipeNutrition(recipe).totals.kcal)} kcal/serv.</p>
          </>
        ) : (
          <p className="mt-1 font-display text-xl text-muted">Nothing planned yet</p>
        )}
        <a href={cta.href} className="mt-auto pt-3 text-sm font-medium text-tomato hover:underline">
          {cta.text} →
        </a>
      </div>
    </div>
  )
}

export default function Home() {
  const { data } = useStore()
  const nav = useNavigate()
  const [open, setOpen] = useState<string | null>(null)
  const t = today()
  const ws = weekStartOf(t)
  const di = dayIndex(t)
  const plan = data.plans[ws]?.entries ?? []
  const recipeOf = (id?: string) => data.recipes.find((r) => r.id === id)
  const todays = plan.filter((e) => e.day === di)
  const breakfast = recipeOf(todays.find((e) => e.slot === 'breakfast')?.recipeId)
  const lunch = recipeOf(todays.find((e) => e.slot === 'lunch')?.recipeId)
  const dinner = recipeOf(todays.find((e) => e.slot === 'dinner')?.recipeId)

  const soon = useMemo(() => expiringSoon(data.inventory, 3), [data.inventory])
  const inStock = data.inventory.filter((i) => i.quantity > 0)
  const low = data.inventory.filter(isLowStock)
  const recs = useMemo(() => data.recipes.map((r) => analyzeRecipe(r, data.inventory)).sort((a, b) => b.score - a.score).slice(0, 3), [data.recipes, data.inventory])
  const toBuy = data.shopping.filter((s) => !s.purchased)
  const member = data.family.find((m) => m.id === data.settings.activeMemberId) ?? data.family[0]
  const catCounts = useMemo(() => {
    const m = new Map<string, number>()
    for (const i of inStock) m.set(i.category, (m.get(i.category) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [inStock])

  const week = useMemo(() => {
    if (!member) return []
    return Array.from({ length: 7 }).map((_, i) => {
      const d = addDays(t, i - 6)
      const n = data.intake.filter((l) => l.memberId === member.id && l.date === d).reduce((a, l) => addNutrients(a, l.nutrients), { ...ZERO })
      return { label: fmtDate(d, { weekday: 'narrow' }), ...n, kcal: Math.round(n.kcal) }
    })
  }, [data.intake, member, t])
  const logged = week.filter((w) => w.kcal > 0)
  const avg = (k: 'satFat' | 'fiber' | 'sodium' | 'protein') => (logged.length ? logged.reduce((s, w) => s + w[k], 0) / logged.length : 0)

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div>
          <p className="mb-3 flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-tomato">
            <span>{fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            <span className="h-px w-10 bg-sand" />
            <span className="font-jp normal-case tracking-normal text-muted">{DAY_JP[di]}曜日</span>
          </p>
          <h1 className="text-5xl font-semibold leading-[0.95] md:text-7xl">
            {greeting()}.
            <br />
            <span className="font-normal italic text-tomato">What's in the box</span> today?
          </h1>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-ink/80">
            {data.settings.householdName} has <strong>{inStock.length} ingredients</strong> in stock
            {soon.length ? (
              <>
                , and <strong className="text-tomato">{soon.length} to use within three days</strong>
              </>
            ) : null}
            . {todays.length ? `${todays.length} meals are planned for today.` : 'Nothing is planned for today yet.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Button variant="primary" size="lg" onClick={() => nav('bento')} icon={<Sparkles size={17} />}>Build a lunchbox</Button>
            <Button size="lg" onClick={() => nav('breakfast')} icon={<Coffee size={17} />}>Breakfast box</Button>
          </div>
        </div>
        <motion.div initial={{ rotate: -4, y: 30, opacity: 0 }} animate={{ rotate: -2, y: 0, opacity: 1 }} transition={{ type: 'spring', damping: 18, stiffness: 90 }} className="linen-bg relative rounded-[34px] p-8 sm:p-12">
          <span className="absolute -top-4 right-8 rotate-6 rounded-full bg-mustard px-4 py-1.5 font-mono text-[11px] uppercase tracking-widest text-charcoal shadow">6:00 a.m. special</span>
          <BentoBox box={getBox('classic')} compartments={getBox('classic').layouts[0].compartments} placements={HERO} showLabels={false} />
          <p className="mt-6 text-center font-jp text-sm text-muted">鮭弁当 — salmon, rice, sesame greens & fruit</p>
        </motion.div>
      </section>

      {/* Today */}
      <section>
        <SectionTitle jp="今日の献立" action={<a href="#/planner" className="text-sm text-muted hover:text-charcoal">Week plan →</a>}>Today's boxes</SectionTitle>
        <div className="grid gap-4 md:grid-cols-3">
          <MealSlotCard label="Breakfast" jp="朝" recipe={breakfast} onOpen={() => breakfast && setOpen(breakfast.id)} cta={breakfast ? { text: 'Open in Breakfast Builder', href: breakfast.breakfast ? `#/breakfast?edit=${breakfast.id}` : '#/breakfast' } : { text: 'Build a breakfast', href: '#/breakfast' }} icon={<Coffee size={36} />} />
          <MealSlotCard label="Lunchbox" jp="弁当" recipe={lunch} onOpen={() => lunch && setOpen(lunch.id)} cta={lunch?.bento ? { text: 'Edit this bento', href: `#/bento?edit=${lunch.id}` } : { text: 'Assemble a bento', href: '#/bento' }} icon={<Utensils size={36} />} />
          <MealSlotCard label="Dinner" jp="夕食" recipe={dinner} onOpen={() => dinner && setOpen(dinner.id)} cta={{ text: dinner ? 'See what else you can cook' : 'Find a recipe', href: '#/cook' }} icon={<Utensils size={36} />} />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Expiring */}
        <section className="lg:col-span-1">
          <SectionTitle jp="早めに使う" action={<a href="#/fridge" className="text-sm text-muted hover:text-charcoal">Fridge →</a>}>Use soon</SectionTitle>
          <div className="card divide-y divide-beige/70">
            {soon.length === 0 ? (
              <p className="p-5 text-sm text-muted">Nothing expires in the next three days.</p>
            ) : (
              soon.slice(0, 6).map((i) => {
                const ex = expiryLabel(i.expirationDate)
                return (
                  <div key={i.id} className="flex items-center gap-3 px-4 py-2.5">
                    <FoodThumb foodId={i.foodId} size={36} kind="raw" />
                    <span className="flex-1 text-sm">{i.name}</span>
                    <span className={cx('rounded-full px-2 py-0.5 font-mono text-[10px]', ex.tone === 'urgent' || ex.tone === 'expired' ? 'bg-tomato text-paper' : 'bg-mustard-soft text-soy')}>{ex.text}</span>
                  </div>
                )
              })
            )}
          </div>
        </section>

        {/* Fridge overview */}
        <section>
          <SectionTitle jp="冷蔵庫">Refrigerator</SectionTitle>
          <div className="card p-5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div><p className="font-display text-3xl font-semibold">{inStock.length}</p><p className="text-[11px] text-muted">in stock</p></div>
              <div><p className="font-display text-3xl font-semibold text-tomato">{soon.length}</p><p className="text-[11px] text-muted">expiring</p></div>
              <div><p className="font-display text-3xl font-semibold text-mustard">{low.length}</p><p className="text-[11px] text-muted">low stock</p></div>
            </div>
            <ul className="mt-4 space-y-1.5">
              {catCounts.slice(0, 6).map(([c, n]) => (
                <li key={c} className="flex items-center gap-3 text-sm">
                  <span className="w-36 truncate">{c}</span>
                  <Meter value={n} max={catCounts[0][1]} className="flex-1" />
                  <span className="w-5 text-right font-mono text-xs text-muted">{n}</span>
                </li>
              ))}
            </ul>
            <Button size="sm" className="mt-4 w-full" icon={<Refrigerator size={14} />} onClick={() => nav('fridge')}>Open My Refrigerator</Button>
          </div>
        </section>

        {/* Grocery */}
        <section>
          <SectionTitle jp="買い物">Grocery reminders</SectionTitle>
          <div className="receipt-edge bg-[#FFFDF7] p-5 font-mono text-xs shadow-[var(--shadow-card)]">
            <p className="mb-2 text-center font-display text-lg font-black not-italic">To buy · {toBuy.length}</p>
            {toBuy.length === 0 ? (
              <p className="py-3 text-center text-muted">Nothing on the list.</p>
            ) : (
              <ul className="space-y-1">
                {toBuy.slice(0, 7).map((s) => (
                  <li key={s.id} className="flex">
                    <span>□ {s.name}</span>
                    <span className="dotted-leader" />
                    <span>{s.quantity} {s.unit}</span>
                  </li>
                ))}
                {toBuy.length > 7 && <li className="text-muted">+ {toBuy.length - 7} more</li>}
              </ul>
            )}
            {low.length > 0 && <p className="mt-3 text-tomato">Low: {low.map((l) => l.name).slice(0, 3).join(', ')}</p>}
            <p className="mt-3 text-muted">
              Spent this week: {fmtMoney(data.purchases.filter((p) => p.date >= ws).reduce((s, p) => s + p.lines.reduce((a, l) => a + l.price, 0), 0), data.settings.currency)}
            </p>
            <Button size="sm" variant="ink" className="mt-3 w-full font-sans" icon={<ShoppingBasket size={14} />} onClick={() => nav('grocery')}>Grocery Journal</Button>
          </div>
        </section>
      </div>

      {/* Recommendations */}
      <section>
        <SectionTitle jp="おすすめ" action={<a href="#/cook" className="flex items-center gap-1 text-sm text-muted hover:text-charcoal">All suggestions <ArrowRight size={14} /></a>}>Cook from your fridge</SectionTitle>
        <div className="grid gap-5 md:grid-cols-3">
          {recs.map((m) => (
            <button key={m.recipe.id} onClick={() => setOpen(m.recipe.id)} className="group text-left">
              <div className="aspect-[16/10] overflow-hidden rounded-2xl border border-beige">
                <div className="h-full transition duration-500 group-hover:scale-105"><RecipeVisual recipe={m.recipe} /></div>
              </div>
              <p className="mt-2 font-display text-xl font-semibold">{m.recipe.name}</p>
              <p className="text-xs text-olive-deep">{m.reasons[0] ?? `${m.have}/${m.required} ingredients in stock`}</p>
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* Week strip */}
        <section>
          <SectionTitle jp="今週">This week's plan</SectionTitle>
          <div className="grid grid-cols-7 gap-1.5">
            {DAY_SHORT.map((d, i) => {
              const es = plan.filter((e) => e.day === i)
              return (
                <a key={d} href="#/planner" className={cx('rounded-2xl border p-2 transition hover:-translate-y-0.5', i === di ? 'border-tomato bg-tomato text-paper' : 'border-beige bg-paper')}>
                  <p className="font-display text-base font-semibold">{d}</p>
                  <p className={cx('mb-2 font-mono text-[10px]', i === di ? 'text-paper/70' : 'text-muted')}>{fmtDate(addDays(ws, i), { day: 'numeric' })}</p>
                  <div className="space-y-1">
                    {es.slice(0, 4).map((e) => (
                      <div key={e.id} className="flex justify-center"><FoodThumb foodId={recipeOf(e.recipeId)?.ingredients.find((x) => x.foodId)?.foodId} size={28} /></div>
                    ))}
                    {!es.length && <p className={cx('text-center text-[10px]', i === di ? 'text-paper/70' : 'text-muted')}>—</p>}
                  </div>
                </a>
              )
            })}
          </div>
        </section>

        {/* Nutrition */}
        <section>
          <SectionTitle jp="栄養" action={<a href="#/nutrition" className="text-sm text-muted hover:text-charcoal">Details →</a>}>Weekly nutrition</SectionTitle>
          {member ? (
            <div className="card p-5">
              <div className="mb-2 flex items-center justify-between">
                <p className="font-medium">{member.name}</p>
                <Badge>{logged.length} days logged · est.</Badge>
              </div>
              <div className="h-24">
                <ResponsiveContainer>
                  <BarChart data={week}>
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#7C7166' }} />
                    <Tooltip formatter={(v) => `${v} kcal`} cursor={{ fill: '#EFE5D4' }} />
                    <Bar dataKey="kcal" fill="#CDB896" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2">
                {(['satFat', 'fiber', 'sodium'] as const).map((k) => {
                  const target = member.targets[k]
                  const v = avg(k)
                  const st = targetStatus(k, v, target)
                  return (
                    <div key={k}>
                      <div className="flex justify-between text-xs">
                        <span>{k === 'satFat' ? 'Saturated fat (limit)' : k === 'fiber' ? 'Fiber (goal)' : 'Sodium'}</span>
                        <span className="font-mono">{v.toFixed(k === 'sodium' ? 0 : 1)} / {target}{k === 'sodium' ? ' mg' : ' g'} avg</span>
                      </div>
                      <Meter value={v} max={target} tone={st.tone} />
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">Add a family member in the Nutrition Center.</p>
          )}
        </section>
      </div>
      <RecipeDetail key={open ?? 'none'} recipeId={open} onClose={() => setOpen(null)} />
    </div>
  )
}
