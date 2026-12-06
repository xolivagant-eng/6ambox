import { motion } from 'framer-motion'
import { Clock, Heart } from 'lucide-react'
import type { RecipeMatch } from '@/utils/matching'
import { recipeNutrition } from '@/utils/nutrition'
import { Stars } from '@/components/ui/bits'
import { RecipeVisual } from './RecipeVisual'
import { cx } from '@/utils/format'

export function RecipeCard({ m, onOpen, rank }: { m: RecipeMatch; onOpen: () => void; rank?: number }) {
  const r = m.recipe
  const kcal = recipeNutrition(r).totals.kcal
  const pct = Math.round(m.coverage * 100)
  return (
    <motion.button layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onClick={onOpen} className="card group flex flex-col overflow-hidden text-left transition hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
      <div className="relative aspect-[4/3] overflow-hidden">
        <div className="h-full w-full transition duration-500 group-hover:scale-105">
          <RecipeVisual recipe={r} />
        </div>
        {rank !== undefined && <span className="absolute left-3 top-3 rounded-full bg-charcoal px-2 py-0.5 font-mono text-[10px] text-paper">#{rank}</span>}
        {r.favorite && <Heart size={18} className="absolute right-3 top-3 fill-tomato text-tomato drop-shadow" />}
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-full bg-paper/95 px-3 py-1.5">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-linen">
            <div className={cx('h-full rounded-full', pct === 100 ? 'bg-olive' : pct >= 60 ? 'bg-mustard' : 'bg-tomato')} style={{ width: `${pct}%` }} />
          </div>
          <span className="font-mono text-[10px]">
            {m.have}/{m.required} in stock
          </span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="font-display text-lg font-semibold leading-tight">{r.name}</p>
        <p className="mt-1 flex items-center gap-2 font-mono text-[11px] text-muted">
          <Clock size={11} /> {r.prepMin + r.cookMin} min · {r.difficulty} · {Math.round(kcal)} kcal/serv.
        </p>
        {m.reasons[0] && <p className="mt-2 text-xs text-olive-deep">✓ {m.reasons[0]}</p>}
        {m.missing.length > 0 && (
          <p className="mt-1 text-xs text-tomato">
            Need: {m.missing.slice(0, 3).map((x) => x.ingredient.name).join(', ')}
            {m.missing.length > 3 ? ` +${m.missing.length - 3}` : ''}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between pt-3">
          <Stars value={r.rating ?? 0} size={12} />
          <span className="font-mono text-[10px] text-muted">match {m.score}</span>
        </div>
      </div>
    </motion.button>
  )
}
