import { useMemo, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { InventoryItem, NutrientKey } from '@/types'
import { getFood } from '@/data/foods'
import { FDA_DV, balanceScore, fmtNutrient, sumFoods } from '@/utils/nutrition'
import { checkNeed } from '@/utils/matching'
import { cx } from '@/utils/format'
import { FoodThumb } from './FoodThumb'

export interface MealLine {
  uid: string
  foodId: string
  grams: number
  where?: string
}

const MACROS: { key: 'protein' | 'carbs' | 'fat' | 'fiber'; label: string; color: string }[] = [
  { key: 'protein', label: 'Protein', color: 'bg-tomato' },
  { key: 'carbs', label: 'Carbohydrates', color: 'bg-mustard' },
  { key: 'fat', label: 'Fat', color: 'bg-soy' },
  { key: 'fiber', label: 'Fiber', color: 'bg-olive' },
]
const DETAIL: NutrientKey[] = ['satFat', 'sodium', 'addedSugar', 'cholesterol']
const DETAIL_LABEL: Partial<Record<NutrientKey, string>> = { satFat: 'Saturated fat', sodium: 'Sodium', addedSugar: 'Added sugar', cholesterol: 'Cholesterol' }

/** Live nutrition for a built meal: energy, macros against daily values, detail nutrients and fridge availability. */
export function NutritionPanel({ title, lines, inventory, footer }: { title: string; lines: MealLine[]; inventory: InventoryItem[]; footer?: ReactNode }) {
  const n = useMemo(() => sumFoods(lines), [lines])
  const avail = useMemo(
    () =>
      Object.fromEntries(
        lines.map((l) => {
          const food = getFood(l.foodId)
          const total = lines.filter((x) => x.foodId === l.foodId).reduce((s, x) => s + x.grams, 0)
          return [l.uid, checkNeed(inventory, l.foodId, food?.name ?? '', total)]
        }),
      ),
    [lines, inventory],
  )
  const missing = lines.filter((l) => avail[l.uid]?.status !== 'have').length
  const kcal = Math.round(n.totals.kcal)
  const macroKcal = n.totals.protein * 4 + n.totals.carbs * 4 + n.totals.fat * 9 || 1

  return (
    <section className="relative rounded-[4px] bg-paper px-5 pb-5 pt-5 text-charcoal shadow-[0_1px_0_rgba(42,38,34,.06),0_26px_44px_-22px_rgba(30,15,5,.55)]" aria-label="Nutrition">
      <header className="border-b-[6px] border-charcoal pb-2">
        <h2 className="font-display text-[34px] font-semibold uppercase leading-none tracking-[0.03em]">NUTRITION</h2>
        <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-muted">
          {title} · {Math.round(n.grams)} g · {lines.length} item{lines.length === 1 ? '' : 's'}
        </p>
      </header>

      <div className="flex items-end justify-between gap-3 border-b-[3px] border-charcoal py-2.5">
        <span className="text-sm font-semibold uppercase tracking-wide">Calories</span>
        <p className="font-display leading-none">
          <motion.span key={kcal} initial={{ opacity: 0.3, y: -6 }} animate={{ opacity: 1, y: 0 }} className="inline-block text-[52px] font-semibold tabular-nums" data-testid="total-kcal">
            {kcal}
          </motion.span>
          <span className="ml-1 text-base text-muted">kcal</span>
        </p>
      </div>
      <p className="mt-1 text-right font-mono text-[10px] text-muted">{Math.round((kcal / FDA_DV.kcal) * 100)}% of a 2,000 kcal day</p>

      <ul className="mt-1">
        {MACROS.map((m) => {
          const v = n.totals[m.key]
          const pct = Math.min(100, (v / FDA_DV[m.key]) * 100)
          return (
            <li key={m.key} className="border-b border-sand/70 py-2">
              <div className="flex items-baseline">
                <span className="text-[13px] font-semibold">{m.label}</span>
                <span className="dotted-leader" />
                <motion.span key={v.toFixed(1)} initial={{ opacity: 0.3 }} animate={{ opacity: 1 }} className="font-display text-xl tabular-nums" data-testid={`macro-${m.key}`}>
                  {m.key === 'fiber' ? v.toFixed(1) : Math.round(v)}
                  <span className="ml-0.5 text-xs text-muted">g</span>
                </motion.span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-[5px] flex-1 overflow-hidden rounded-full bg-linen">
                  <div className={cx('h-full rounded-full transition-all duration-500', m.color)} style={{ width: `${pct}%` }} />
                </div>
                <span className="w-12 text-right font-mono text-[10px] text-muted">{Math.round((v / FDA_DV[m.key]) * 100)}% DV</span>
              </div>
            </li>
          )
        })}
      </ul>

      {/* where the energy comes from */}
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-linen" aria-hidden>
        <span className="bg-tomato transition-all" style={{ width: `${((n.totals.protein * 4) / macroKcal) * 100}%` }} />
        <span className="bg-mustard transition-all" style={{ width: `${((n.totals.carbs * 4) / macroKcal) * 100}%` }} />
        <span className="bg-soy transition-all" style={{ width: `${((n.totals.fat * 9) / macroKcal) * 100}%` }} />
      </div>
      <p className="mt-1 flex justify-between font-mono text-[9px] uppercase tracking-wider text-muted">
        <span className="text-tomato">protein</span>
        <span className="text-mustard">carbs</span>
        <span className="text-soy">fat</span>
      </p>

      <details className="group mt-3 border-y border-sand/70 py-2 text-xs">
        <summary className="cursor-pointer list-none font-semibold uppercase tracking-wide text-ink marker:hidden">
          More nutrients <span className="text-muted group-open:hidden">+</span>
          <span className="hidden text-muted group-open:inline">−</span>
        </summary>
        <div className="mt-2 grid grid-cols-1 gap-y-1">
          {DETAIL.map((k) => (
            <div key={k} className="flex justify-between gap-2">
              <span className="text-muted">{DETAIL_LABEL[k]}</span>
              <span className="tabular-nums">
                {fmtNutrient(k, n.totals[k])}
                {n.partial.has(k) && lines.length > 0 ? '*' : ''}
              </span>
            </div>
          ))}
          <div className="flex justify-between gap-2">
            <span className="text-muted">Balance</span>
            <span className="tabular-nums">{lines.length ? `${balanceScore(n.totals)}/100` : '—'}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-muted">In your kitchen</span>
            <span className={cx('tabular-nums', missing ? 'text-tomato' : 'text-olive')}>{lines.length ? (missing ? `${missing} to buy` : 'everything') : '—'}</span>
          </div>
        </div>
      </details>

      <div className="pt-3">
        {lines.length === 0 ? (
          <p className="py-3 text-center text-sm text-muted">Pick a dish from the board — its nutrition appears here.</p>
        ) : (
          <ul className="scroll-thin max-h-[184px] space-y-1.5 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {lines.map((l) => {
                const food = getFood(l.foodId)
                if (!food) return null
                const a = avail[l.uid]
                return (
                  <motion.li key={l.uid} layout initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-[13px]">
                    <FoodThumb foodId={l.foodId} size={26} plate={false} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate leading-tight">{food.name}</span>
                      <span className="block font-mono text-[10px] text-muted">
                        {Math.round(l.grams)} g{l.where ? ` · ${l.where}` : ''} ·{' '}
                        <span className={a?.status === 'have' ? 'text-olive' : a?.status === 'partial' ? 'text-mustard' : 'text-tomato'}>{a?.status === 'have' ? 'in fridge' : a?.status === 'partial' ? 'short' : 'to buy'}</span>
                      </span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">{Math.round((food.per100g.kcal * l.grams) / 100)} kcal</span>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        )}
        <p className="mt-3 text-[9.5px] leading-snug text-muted">
          Estimated from ingredient weights × USDA FoodData Central reference values (some composite estimates). * not reported for every ingredient. Not medical advice.
        </p>
        {footer && <div className="mt-4">{footer}</div>}
      </div>
    </section>
  )
}
