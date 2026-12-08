import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BringToFront, Minus, Plus, RotateCcw, RotateCw, SendToBack, Shuffle, Trash2, X } from 'lucide-react'
import type { ReactNode } from 'react'
import type { BentoPlacement, PlacementArrange } from '@/types'
import { BENTO_STEPS, isOverlay, type Compartment } from '@/data/boxes'
import { getFood } from '@/data/foods'
import { getFoodAsset } from '@/data/foodAssets'
import { FoodThumb } from '@/components/food/FoodThumb'
import { Stepper } from '@/components/ui/bits'
import { withPhoto } from './IngredientBoard'

const btn = 'flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border border-beige bg-paper px-1.5 text-xs text-ink transition hover:border-sand hover:bg-linen disabled:opacity-40'

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted">{label}</p>
      <div className="flex items-center gap-1">{children}</div>
    </div>
  )
}

/** Fine-tuning for one portion in the tray: amount, rotation, size, position, layer, well. */
export function PortionEditor({
  p,
  comps,
  compLabel,
  onClose,
  setGrams,
  arrange,
  move,
  swap,
  remove,
}: {
  p: BentoPlacement
  comps: Compartment[]
  compLabel: (id: string) => string
  onClose: () => void
  setGrams: (g: number) => void
  arrange: (patch: PlacementArrange | null) => void
  move: (compartmentId: string) => void
  swap: (foodId: string) => void
  remove: () => void
}) {
  const f = getFood(p.foodId)
  if (!f) return null
  const a = p.arrange ?? {}
  const photo = !!getFoodAsset(p.foodId, 'cooked')
  const nudge = (k: 'dx' | 'dy', d: number) => arrange({ [k]: Math.max(-0.3, Math.min(0.3, +((a[k] ?? 0) + d).toFixed(2))) })
  const rotate = (d: number) => arrange({ rot: (((a.rot ?? 0) + d + 540) % 360) - 180 })
  const alternatives = withPhoto(BENTO_STEPS.find((s) => s.foods.includes(p.foodId))?.foods ?? []).filter((x) => x !== p.foodId)

  return (
    <div className="mt-3 rounded-2xl bg-paper p-3 text-charcoal shadow-[0_18px_30px_-18px_rgba(0,0,0,.6)]" role="group" aria-label={`Adjust ${f.name}`}>
      <div className="flex items-center gap-2">
        <FoodThumb foodId={p.foodId} size={40} plate={false} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold leading-tight">{f.name}</p>
          <select value={p.compartmentId} onChange={(e) => move(e.target.value)} aria-label={`Compartment for ${f.name}`} className="rounded-md bg-transparent font-mono text-[11px] text-muted hover:text-charcoal">
            {comps.map((c) => (
              <option key={c.id} value={c.id}>
                {isOverlay(f.group) ? 'on ' : 'in '}
                {compLabel(c.id)}
              </option>
            ))}
          </select>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-linen hover:text-charcoal">
          <X size={16} />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3">
        <Group label={`Amount · ${Math.round((f.per100g.kcal * p.grams) / 100)} kcal`}>
          <Stepper value={p.grams} step={f.step} min={f.step} max={1000} onChange={setGrams} format={(v) => `${Math.round(v)} g`} />
        </Group>
        {photo && (
          <>
            <Group label={`Rotate · ${Math.round(a.rot ?? 0)}°`}>
              <button type="button" aria-label="Rotate left" className={btn} onClick={() => rotate(-15)}><RotateCcw size={13} /></button>
              <button type="button" aria-label="Rotate right" className={btn} onClick={() => rotate(15)}><RotateCw size={13} /></button>
            </Group>
            <Group label={`Size · ${Math.round((a.scale ?? 1) * 100)}%`}>
              <button type="button" aria-label="Smaller pieces" className={btn} onClick={() => arrange({ scale: Math.max(0.6, +((a.scale ?? 1) - 0.1).toFixed(2)) })}><Minus size={13} /></button>
              <button type="button" aria-label="Bigger pieces" className={btn} onClick={() => arrange({ scale: Math.min(1.6, +((a.scale ?? 1) + 0.1).toFixed(2)) })}><Plus size={13} /></button>
            </Group>
            <Group label="Position">
              <button type="button" aria-label="Nudge left" className={btn} onClick={() => nudge('dx', -0.05)}><ArrowLeft size={13} /></button>
              <button type="button" aria-label="Nudge up" className={btn} onClick={() => nudge('dy', -0.05)}><ArrowUp size={13} /></button>
              <button type="button" aria-label="Nudge down" className={btn} onClick={() => nudge('dy', 0.05)}><ArrowDown size={13} /></button>
              <button type="button" aria-label="Nudge right" className={btn} onClick={() => nudge('dx', 0.05)}><ArrowRight size={13} /></button>
            </Group>
            <Group label="Layer">
              <button type="button" aria-label="Bring forward" className={btn} onClick={() => arrange({ z: (a.z ?? 0) + 1 })}><BringToFront size={13} /></button>
              <button type="button" aria-label="Send back" className={btn} onClick={() => arrange({ z: (a.z ?? 0) - 1 })}><SendToBack size={13} /></button>
            </Group>
          </>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-beige pt-3">
        {photo && (
          <button type="button" className={btn} onClick={() => arrange({ seed: (a.seed ?? 0) + 1 })}>
            <Shuffle size={13} /> Re-arrange
          </button>
        )}
        {alternatives.length > 0 && (
          <select aria-label={`Swap ${f.name}`} value="" onChange={(e) => e.target.value && swap(e.target.value)} className="h-8 rounded-lg border border-beige bg-paper px-2 text-xs hover:border-sand">
            <option value="">Swap for…</option>
            {alternatives.map((x) => (
              <option key={x} value={x}>{getFood(x)?.name}</option>
            ))}
          </select>
        )}
        <button type="button" className="text-[11px] text-muted underline decoration-dotted hover:text-tomato disabled:opacity-40" disabled={!p.arrange} onClick={() => arrange(null)}>
          Reset arrangement
        </button>
        <button type="button" onClick={remove} className="ml-auto flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-tomato hover:bg-tomato-soft">
          <Trash2 size={13} /> Take out
        </button>
      </div>
    </div>
  )
}
