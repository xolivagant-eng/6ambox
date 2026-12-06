import { useMemo, type ReactNode } from 'react'
import { motion } from 'framer-motion'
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
    <section className="card overflow-hidden" aria-label="Nutrition">
      <div className="border-b border-beige px-5 pb-4 pt-5">
        <p className="eyebrow">Nutrition · {title}</p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <p className="font-display leading-none">
            <motion.span key={kcal} initial={{ opacity: 0.4, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-5xl font-semibold tabular-nums" data-testid="total-kcal">
              {kcal}
            </motion.span>
            <span className="ml-1.5 text-lg text-muted">kcal</span>
          </p>
          <p className="text-right font-mono text-[11px] leading-snug text-muted">
            {Math.round(n.grams)} g · {lines.length} item{lines.length === 1 ? '' : 's'}
            <br />
            {Math.round((kcal / FDA_DV.kcal) * 100)}% of a 2,000 kcal day
          </p>
        </div>
        {/* energy split */}
        <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-linen" aria-hidden>
          <span className="bg-tomato transition-all" style={{ width: `${((n.totals.protein * 4) / macroKcal) * 100}%` }} />
          <span className="bg-mustard transition-all" style={{ width: `${((n.totals.carbs * 4) / macroKcal) * 100}%` }} />
          <span className="bg-soy transition-all" style={{ width: `${((n.totals.fat * 9) / macroKcal) * 100}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-beige">
        {MACROS.map((m) => {
          const v = n.totals[m.key]
          const pct = Math.min(100, (v / FDA_DV[m.key]) * 100)
          return (
            <div key={m.key} className="bg-paper px-5 py-3.5">
              <p className="text-xs text-muted">{m.label}</p>
              <p className="font-display text-2xl tabular-nums" data-testid={`macro-${m.key}`}>
                {m.key === 'fiber' ? v.toFixed(1) : Math.round(v)}
                <span className="ml-0.5 text-sm text-muted">g</span>
              </p>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-linen">
                <div className={cx('h-full rounded-full transition-all duration-500', m.color)} style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 font-mono text-[10px] text-muted">{Math.round((v / FDA_DV[m.key]) * 100)}% DV</p>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-x-5 gap-y-1 border-y border-beige px-5 py-3 text-xs">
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

      <div className="px-5 py-4">
        {lines.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">Add food to the tray to see its nutrition.</p>
        ) : (
          <ul className="space-y-2">
            {lines.map((l) => {
              const food = getFood(l.foodId)
              if (!food) return null
              const a = avail[l.uid]
              return (
                <li key={l.uid} className="flex items-center gap-2.5 text-sm">
                  <FoodThumb foodId={l.foodId} size={28} plate={false} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{food.name}</span>
                    <span className="block font-mono text-[10px] text-muted">
                      {Math.round(l.grams)} g{l.where ? ` · ${l.where}` : ''}
                    </span>
                  </span>
                  <span className={cx('font-mono text-[10px]', a?.status === 'have' ? 'text-olive' : a?.status === 'partial' ? 'text-mustard' : 'text-tomato')}>
                    {a?.status === 'have' ? 'in fridge' : a?.status === 'partial' ? 'short' : 'to buy'}
                  </span>
                  <span className="w-16 text-right font-mono text-xs tabular-nums">{Math.round((food.per100g.kcal * l.grams) / 100)} kcal</span>
                </li>
              )
            })}
          </ul>
        )}
        <p className="mt-3 text-[10px] leading-snug text-muted">
          Estimated from ingredient weights × USDA FoodData Central reference values (some composite estimates). * not reported for every ingredient. Not medical advice.
        </p>
        {footer && <div className="mt-4">{footer}</div>}
      </div>
    </section>
  )
}
