import { useMemo, type ReactNode } from 'react'
import type { InventoryItem, NutrientKey } from '@/types'
import { getFood } from '@/data/foods'
import { sumFoods, fmtNutrient, balanceScore } from '@/utils/nutrition'
import { checkNeed } from '@/utils/matching'
import { cx } from '@/utils/format'

export interface ReceiptLine {
  uid: string
  foodId: string
  grams: number
  where?: string
}

const NUTRI_ROWS: NutrientKey[] = ['protein', 'carbs', 'fat', 'satFat', 'fiber', 'sodium', 'addedSugar', 'cholesterol']

/** Receipt-style summary of a built meal with live nutrition & fridge availability. */
export function MealReceipt({ title, jp, lines, inventory, orderNo, footer, servings = 1 }: { title: string; jp: string; lines: ReceiptLine[]; inventory: InventoryItem[]; orderNo: string; footer?: ReactNode; servings?: number }) {
  const n = useMemo(() => sumFoods(lines), [lines])
  const avail = useMemo(
    () =>
      Object.fromEntries(
        lines.map((l) => {
          const food = getFood(l.foodId)
          const totalForFood = lines.filter((x) => x.foodId === l.foodId).reduce((s, x) => s + x.grams, 0) * servings
          return [l.uid, checkNeed(inventory, l.foodId, food?.name ?? '', totalForFood)]
        }),
      ),
    [lines, inventory, servings],
  )
  const missing = lines.filter((l) => avail[l.uid]?.status === 'missing' || avail[l.uid]?.status === 'partial').length
  const score = balanceScore(n.totals)
  const now = new Date()

  return (
    <div className="receipt-edge relative bg-[#FFFDF7] px-5 pb-6 pt-7 font-mono text-[11.5px] text-charcoal shadow-[var(--shadow-lift)]">
      <div className="text-center">
        <p className="font-display text-xl font-black tracking-tight not-italic">
          6AM<span className="text-tomato">BOX</span>
        </p>
        <p className="font-jp text-sm">{jp}</p>
        <p className="mt-1 uppercase tracking-[0.2em] text-muted">{title}</p>
        <p className="mt-1 text-[10px] text-muted">
          No. {orderNo} · {now.toLocaleDateString()} {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
      <div className="my-3 border-t border-dashed border-charcoal/40" />
      {lines.length === 0 ? (
        <p className="py-6 text-center text-muted">— nothing selected yet —</p>
      ) : (
        <ul className="space-y-1.5">
          {lines.map((l) => {
            const food = getFood(l.foodId)
            if (!food) return null
            const a = avail[l.uid]
            const kcal = (food.per100g.kcal * l.grams) / 100
            return (
              <li key={l.uid}>
                <div className="flex items-baseline">
                  <span className="truncate">{food.name}</span>
                  <span className="dotted-leader" />
                  <span className="tabular-nums">{Math.round(kcal)} kcal</span>
                </div>
                <div className="flex justify-between text-[10px] text-muted">
                  <span>
                    {Math.round(l.grams)} g{l.where ? ` · ${l.where}` : ''}
                  </span>
                  <span className={cx(a?.status === 'have' ? 'text-olive' : a?.status === 'partial' ? 'text-mustard' : 'text-tomato')}>
                    {a?.status === 'have' ? '✓ in kitchen' : a?.status === 'partial' ? `◐ short ${Math.round((a.needGrams ?? 0) - (a.haveGrams ?? 0))} g` : '✕ to buy'}
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <div className="my-3 border-t border-dashed border-charcoal/40" />
      <div className="flex items-baseline justify-between text-sm font-semibold">
        <span>TOTAL ENERGY</span>
        <span className="tabular-nums">{Math.round(n.totals.kcal)} kcal</span>
      </div>
      <div className="flex justify-between text-[10px] text-muted">
        <span>Weight {Math.round(n.grams)} g</span>
        <span>{lines.length} items</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-0.5">
        {NUTRI_ROWS.map((k) => (
          <div key={k} className="flex justify-between">
            <span className="text-muted">{({ protein: 'Protein', carbs: 'Carbs', fat: 'Total fat', satFat: 'Sat. fat', fiber: 'Fiber', sodium: 'Sodium', addedSugar: 'Added sugar', cholesterol: 'Cholest.' } as Record<string, string>)[k]}</span>
            <span className="tabular-nums">
              {fmtNutrient(k, n.totals[k])}
              {n.partial.has(k) && lines.length > 0 ? '*' : ''}
            </span>
          </div>
        ))}
      </div>
      <div className="my-3 border-t border-dashed border-charcoal/40" />
      <div className="flex items-center justify-between">
        <span>BALANCE</span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-20 overflow-hidden rounded-full bg-linen">
            <span className="block h-full bg-olive" style={{ width: `${score}%` }} />
          </span>
          {lines.length ? score : '—'}/100
        </span>
      </div>
      <div className="flex items-center justify-between">
        <span>AVAILABILITY</span>
        <span className={missing ? 'text-tomato' : 'text-olive'}>{lines.length ? (missing ? `${missing} to buy` : 'all in kitchen') : '—'}</span>
      </div>
      <p className="mt-3 text-[9.5px] leading-snug text-muted">
        Estimated values: ingredient weight × USDA FoodData Central reference data (some composite estimates). * not reported for every ingredient.
      </p>
      <div className="mt-3 flex h-8 items-end justify-center gap-[2px]" aria-hidden>
        {Array.from({ length: 38 }).map((_, i) => (
          <span key={i} className="bg-charcoal" style={{ width: (i * 7) % 3 === 0 ? 2 : 1, height: `${60 + ((i * 37) % 40)}%` }} />
        ))}
      </div>
      {footer && <div className="mt-4 font-sans">{footer}</div>}
    </div>
  )
}
