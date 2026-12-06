import type { NutrientKey, Nutrients } from '@/types'
import { fmtNutrient } from '@/utils/nutrition'
import { FDA_DV } from '@/utils/nutrition'

const ROWS: { key: NutrientKey; label: string; indent?: boolean; dv?: number; bold?: boolean }[] = [
  { key: 'fat', label: 'Total fat', dv: FDA_DV.fat, bold: true },
  { key: 'satFat', label: 'Saturated fat', indent: true, dv: FDA_DV.satFat },
  { key: 'transFat', label: 'Trans fat', indent: true },
  { key: 'cholesterol', label: 'Cholesterol', dv: 300, bold: true },
  { key: 'sodium', label: 'Sodium', dv: FDA_DV.sodium, bold: true },
  { key: 'carbs', label: 'Total carbohydrate', dv: FDA_DV.carbs, bold: true },
  { key: 'fiber', label: 'Dietary fiber', indent: true, dv: FDA_DV.fiber },
  { key: 'addedSugar', label: 'Added sugars', indent: true, dv: FDA_DV.addedSugar },
  { key: 'protein', label: 'Protein', bold: true },
]

/** Classic nutrition-facts panel, clearly marked as an estimate. */
export function NutritionLabel({ n, partial, grams, title = 'Nutrition (estimated)', compact = false }: { n: Nutrients; partial?: Set<NutrientKey>; grams?: number; title?: string; compact?: boolean }) {
  return (
    <div className="rounded-xl border-2 border-charcoal bg-paper p-3 font-sans text-charcoal">
      <div className="flex items-baseline justify-between border-b-8 border-charcoal pb-1">
        <h4 className="font-display text-xl font-black leading-none">{title}</h4>
        {grams !== undefined && <span className="text-xs text-muted">{Math.round(grams)} g</span>}
      </div>
      <div className="flex items-end justify-between border-b-4 border-charcoal py-1">
        <span className="text-sm font-bold">Calories</span>
        <span className="font-display text-3xl font-black leading-none">{Math.round(n.kcal)}</span>
      </div>
      {!compact && <div className="border-b border-charcoal py-0.5 text-right text-[10px] font-bold">% Daily Value*</div>}
      {ROWS.map((r) => {
        const v = n[r.key]
        const isPartial = partial?.has(r.key)
        return (
          <div key={r.key} className="flex justify-between border-b border-charcoal/40 py-0.5 text-xs">
            <span className={r.indent ? 'pl-3' : ''}>
              <span className={r.bold ? 'font-bold' : ''}>{r.label}</span> {fmtNutrient(r.key, v)}
              {isPartial && v !== undefined && <span className="ml-1 text-[10px] text-muted" title="Not reported for every ingredient">(partial)</span>}
            </span>
            {r.dv && v !== undefined ? <span className="font-bold">{Math.round((v / r.dv) * 100)}%</span> : <span />}
          </div>
        )
      })}
      <p className="mt-1.5 text-[10px] leading-snug text-muted">
        *Estimated from ingredient weights × USDA FoodData Central reference values (some composite). % DV based on a 2,000 kcal diet. Not medical advice.
      </p>
    </div>
  )
}
