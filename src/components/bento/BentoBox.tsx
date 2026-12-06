import { AnimatePresence, motion } from 'framer-motion'
import { useId, useMemo, type DragEvent } from 'react'
import type { BentoPlacement } from '@/types'
import { getFood } from '@/data/foods'
import { isOverlay, type BoxType, type Compartment } from '@/data/boxes'
import { ArtDefs, overlay, renderFood, rng } from '@/components/food/FoodArt'
import { cx } from '@/utils/format'

interface Props {
  box: BoxType
  compartments: Compartment[]
  placements: BentoPlacement[]
  labels?: Record<string, string>
  activeCompartment?: string | null
  onCompartmentClick?: (id: string) => void
  onDropFood?: (foodId: string, compartmentId: string) => void
  onMovePlacement?: (uid: string, compartmentId: string) => void
  interactive?: boolean
  showLabels?: boolean
  className?: string
}

/** Leaf-shaped "baran" divider placed between foods sharing a well. */
function Baran({ vertical, at }: { vertical: boolean; at: number }) {
  const teeth = 9
  let d = ''
  for (let i = 0; i <= teeth; i++) {
    const a = (i / teeth) * 100
    const b = i % 2 ? 0 : 100
    d += vertical ? `${i ? 'L' : 'M'}${b} ${a}` : `${i ? 'L' : 'M'}${a} ${b}`
  }
  return (
    <div
      className="pointer-events-none absolute z-10"
      style={vertical ? { left: `${at}%`, top: '4%', height: '92%', width: 7, transform: 'translateX(-50%)' } : { top: `${at}%`, left: '4%', width: '92%', height: 7, transform: 'translateY(-50%)' }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
        <path d={d} fill="#4F8A2E" />
      </svg>
    </div>
  )
}

function CompartmentView({ comp, box, items, tops, label, active, interactive, showLabels, onClick, onDrop, seed }: {
  comp: Compartment
  box: BoxType
  items: BentoPlacement[]
  tops: BentoPlacement[]
  label: string
  active: boolean
  interactive: boolean
  showLabels: boolean
  onClick?: () => void
  onDrop?: (e: DragEvent) => void
  seed: string
}) {
  const id = useId().replace(/:/g, '')
  const total = items.reduce((s, p) => s + p.grams, 0)
  const fill = Math.max(0.3, Math.min(1.15, total / comp.capacity))
  const vertical = (comp.w / comp.h) * box.aspect >= 1 // split side-by-side when wide
  const style = box.style

  // Region sizes proportional to weight, min 22%
  const regions = useMemo(() => {
    if (!items.length) return []
    const raw = items.map((p) => Math.max(p.grams, 1))
    const sum = raw.reduce((a, b) => a + b, 0)
    let shares = raw.map((g) => Math.max(0.22, g / sum))
    const s2 = shares.reduce((a, b) => a + b, 0)
    shares = shares.map((x) => x / s2)
    let acc = 0
    return items.map((p, i) => {
      const start = acc
      acc += shares[i]
      return { p, start, size: shares[i] }
    })
  }, [items])

  const pxAspect = (comp.w / comp.h) * box.aspect

  return (
    <motion.div
      layout
      onClick={onClick}
      onDragOver={interactive ? (e) => e.preventDefault() : undefined}
      onDrop={onDrop}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `${label} compartment${active ? ' (selected)' : ''}` : undefined}
      onKeyDown={interactive ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick?.() : undefined}
      className={cx('absolute overflow-hidden', interactive && 'cursor-pointer')}
      style={{
        left: `${comp.x}%`,
        top: `${comp.y}%`,
        width: `${comp.w}%`,
        height: `${comp.h}%`,
        borderRadius: comp.round ? '999px' : style.wellRadius,
        background: style.well,
        boxShadow: `inset 0 3px 8px ${style.glass ? 'rgba(60,90,88,.18)' : 'rgba(0,0,0,.28)'}, inset 0 0 0 1.5px ${style.wellEdge}`,
        outline: active ? '3px solid #F4ECDF' : undefined,
        outlineOffset: active ? -3 : undefined,
      }}
    >
      {!items.length && !tops.length && (
        <div className={cx('absolute inset-1.5 flex items-center justify-center border-2 border-dashed text-center', style.glass ? 'border-[#9FB2AE]' : 'border-white/25')} style={{ borderRadius: comp.round ? 999 : style.wellRadius - 3 }}>
          <span className={cx('px-1 font-mono text-[9px] uppercase tracking-widest sm:text-[10px]', box.id === 'classic' ? 'text-white/55' : 'text-charcoal/40')}>{label}</span>
        </div>
      )}
      <AnimatePresence initial={false}>
        {regions.map(({ p, start, size }) => {
          const food = getFood(p.foodId)
          if (!food) return null
          const w = vertical ? 100 * pxAspect * size : 100 * pxAspect
          const h = vertical ? 100 : 100 * size
          return (
            <motion.div
              key={p.uid}
              layout
              initial={{ scale: 0.4, opacity: 0, rotate: -6 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: 'spring', damping: 17, stiffness: 260 }}
              className="absolute"
              style={vertical ? { left: `${start * 100}%`, top: 0, width: `${size * 100}%`, height: '100%' } : { top: `${start * 100}%`, left: 0, height: `${size * 100}%`, width: '100%' }}
              title={`${food.name} · ${Math.round(p.grams)} g`}
            >
              <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="h-full w-full">
                <ArtDefs id={`${id}${p.uid}`} />
                {renderFood(food.art, { w, h, fill, rand: rng(seed + p.uid), id: `${id}${p.uid}` }, food.color)}
              </svg>
            </motion.div>
          )
        })}
      </AnimatePresence>
      {regions.slice(1).map(({ p, start }) => (
        <Baran key={`b-${p.uid}`} vertical={vertical} at={start * 100} />
      ))}
      <AnimatePresence>
        {tops.map((t) => {
          const food = getFood(t.foodId)
          if (!food) return null
          const w = 100 * pxAspect
          return (
            <motion.svg
              key={t.uid}
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              viewBox={`0 0 ${w} 100`}
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-20 h-full w-full"
            >
              {overlay(food.art, { w, h: 100, fill: 1, rand: rng(seed + t.uid), id }, t.grams / food.portion)}
            </motion.svg>
          )
        })}
      </AnimatePresence>
      {showLabels && (items.length > 0 || tops.length > 0) && (
        <span className="absolute bottom-1 left-1.5 z-30 rounded-full bg-charcoal/70 px-1.5 py-px font-mono text-[8.5px] uppercase tracking-wider text-paper">
          {label}
          {total > comp.capacity * 1.1 && ' · full!'}
        </span>
      )}
      {active && <motion.span layoutId="active-well" className="pointer-events-none absolute inset-0 z-30 rounded-[inherit] ring-[3px] ring-tomato ring-inset" />}
    </motion.div>
  )
}

export function BentoBox({ box, compartments, placements, labels, activeCompartment, onCompartmentClick, onDropFood, onMovePlacement, interactive = false, showLabels = true, className }: Props) {
  const seed = box.id
  const style = box.style
  return (
    <div className={cx('relative w-full', className)} style={{ aspectRatio: `${box.aspect}` }}>
      {/* shadow */}
      <div className="absolute inset-x-[4%] -bottom-[5%] h-[14%] rounded-[50%] bg-charcoal/25 blur-xl" />
      <div
        className="absolute inset-0"
        style={{
          borderRadius: style.radius,
          background: style.glass ? `linear-gradient(160deg, rgba(255,255,255,.75), ${style.shell})` : `linear-gradient(160deg, ${style.rim}, ${style.shell} 55%)`,
          boxShadow: style.glass
            ? `inset 0 0 0 2px ${style.rim}, inset 0 0 0 6px rgba(255,255,255,.5), 0 24px 40px -20px rgba(40,60,58,.5)`
            : `inset 0 1px 0 rgba(255,255,255,.15), inset 0 0 0 1px rgba(0,0,0,.25), 0 26px 40px -22px rgba(42,38,34,.7)`,
        }}
      >
        {box.id === 'breakfast' && (
          <div className="pointer-events-none absolute inset-0 opacity-30" style={{ borderRadius: style.radius, backgroundImage: 'repeating-linear-gradient(95deg, transparent 0 9px, rgba(120,80,40,.25) 9px 10px)' }} />
        )}
        {style.glass && style.lid && <div className="absolute -top-[3%] left-[8%] right-[8%] h-[4%] rounded-t-xl" style={{ background: style.lid, opacity: 0.85 }} />}
        <div className="absolute" style={{ inset: `${style.padding}%` }}>
          {compartments.map((c) => {
            const here = placements.filter((p) => p.compartmentId === c.id)
            const items = here.filter((p) => !isOverlay(getFood(p.foodId)?.group ?? 'carb'))
            const tops = here.filter((p) => isOverlay(getFood(p.foodId)?.group ?? 'carb'))
            return (
              <CompartmentView
                key={c.id}
                comp={c}
                box={box}
                items={items}
                tops={tops}
                seed={seed + c.id}
                label={labels?.[c.id] ?? c.label}
                active={activeCompartment === c.id}
                interactive={interactive}
                showLabels={showLabels}
                onClick={onCompartmentClick ? () => onCompartmentClick(c.id) : undefined}
                onDrop={
                  interactive
                    ? (e) => {
                        e.preventDefault()
                        const food = e.dataTransfer.getData('application/x-6ambox-food')
                        const move = e.dataTransfer.getData('application/x-6ambox-placement')
                        if (food) onDropFood?.(food, c.id)
                        else if (move) onMovePlacement?.(move, c.id)
                      }
                    : undefined
                }
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}
