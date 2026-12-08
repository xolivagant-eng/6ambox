import { AnimatePresence, motion } from 'framer-motion'
import { memo, useId, useMemo, type DragEvent, type ReactNode } from 'react'
import type { BentoPlacement } from '@/types'
import { getFood } from '@/data/foods'
import { getFoodAsset } from '@/data/foodAssets'
import { isOverlay, trayGeometry, type BoxType, type Compartment, type WellGeometry } from '@/data/boxes'
import { ArtDefs, overlay, renderFood, rng } from '@/components/food/FoodArt'
import { arrangePieces, FoodPieces, FoodShadowFilter, type Rect } from '@/components/food/FoodComposition'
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
  /** Visible tray thickness (tray units) for an elevated, slightly-from-the-front view. */
  depth?: number
  className?: string
}

/*
 * Rendering layers (bottom → top), all in tray units (width 1000):
 *  1. tray base           4. wall shading cast onto the food
 *  2. compartment floors  5. rim + divider walls
 *  3. food (clipped)      6. highlights / glass sheen
 * Food is clipped to each well's own path, so nothing can cross a divider.
 */

interface Region extends Rect {
  p: BentoPlacement
  share: number
}

/** Splits a well between foods along its long side, proportional to weight (min 22% each). */
function splitWell(well: Rect, items: BentoPlacement[]): Region[] {
  if (!items.length) return []
  const raw = items.map((p) => Math.max(p.grams, 1))
  const sum = raw.reduce((a, b) => a + b, 0)
  let shares = raw.map((g) => Math.max(0.22, g / sum))
  const s2 = shares.reduce((a, b) => a + b, 0)
  shares = shares.map((x) => x / s2)
  const horizontal = well.w >= well.h
  let acc = 0
  return items.map((p, i) => {
    const start = acc
    acc += shares[i]
    return horizontal
      ? { p, share: shares[i], x: well.x + start * well.w, y: well.y, w: shares[i] * well.w, h: well.h }
      : { p, share: shares[i], x: well.x, y: well.y + start * well.h, w: well.w, h: shares[i] * well.h }
  })
}

const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, w: r.w + 2 * by, h: r.h + 2 * by })

/** Green "baran" grass divider between two illustrated foods. */
function Baran({ a, b, horizontal }: { a: Rect; b: Rect; horizontal: boolean }) {
  const teeth = 9
  let d = ''
  if (horizontal) {
    const x = b.x
    const y0 = a.y + a.h * 0.05
    const len = a.h * 0.9
    for (let i = 0; i <= teeth; i++) d += `${i ? 'L' : 'M'}${x + (i % 2 ? -5 : 5)} ${y0 + (i / teeth) * len}`
  } else {
    const y = b.y
    const x0 = a.x + a.w * 0.05
    const len = a.w * 0.9
    for (let i = 0; i <= teeth; i++) d += `${i ? 'L' : 'M'}${x0 + (i / teeth) * len} ${y + (i % 2 ? -5 : 5)}`
  }
  return <path d={`${d}`} fill="none" stroke="#4F8A2E" strokeWidth="7" strokeLinejoin="miter" />
}

const WellFood = memo(function WellFood({ well, items, tops, seed, shadowId }: { well: WellGeometry; items: BentoPlacement[]; tops: BentoPlacement[]; seed: string; shadowId: string }) {
  const uid = useId().replace(/:/g, '')
  const cap = well.comp.capacity
  const total = items.reduce((s, p) => s + p.grams, 0)
  const wellRect: Rect = { x: well.x, y: well.y, w: well.w, h: well.h }
  const k = 100 / well.h // illustration scale: well height = 100 art units

  const asset = (p: BentoPlacement) => getFoodAsset(p.foodId, 'cooked')
  // Only carbohydrate beds (rice, noodles) sit underneath other food.
  const beds = items.filter((p) => ['bed', 'fill'].includes(asset(p)?.arrange?.mode ?? '') && getFood(p.foodId)?.group === 'carb')
  // Layer order: hand-set z first, then the order the food was added.
  const others = items.filter((p) => !beds.includes(p)).sort((a, b) => (a.arrange?.z ?? 0) - (b.arrange?.z ?? 0))
  // A bed (rice, noodles) under other food covers the whole well, like rice under a topping.
  const layered = beds.length > 0 && others.length > 0
  const regions = layered ? [...splitWell(wellRect, beds), ...splitWell(wellRect, others)] : splitWell(wellRect, items)
  const horizontal = well.w >= well.h

  const nodes: ReactNode[] = regions.map((rg) => {
    const food = getFood(rg.p.foodId)
    if (!food) return null
    const a = asset(rg.p)
    const isBed = a?.arrange?.mode === 'bed' || a?.arrange?.mode === 'fill'
    const fill = layered && !isBed ? rg.p.grams / (cap * rg.share) : layered ? total / cap : rg.p.grams / (cap * rg.share)
    let body: ReactNode
    const arr = rg.p.arrange
    if (a) {
      const region = grow(rg, Math.min(well.w, well.h) * 0.05)
      const tuned = arr?.scale ? { ...a, arrange: { mode: 'pieces' as const, ...a.arrange, scale: (a.arrange?.scale ?? 1) * arr.scale } } : a
      const pieces = arrangePieces(tuned, region, rg.p.grams, fill, `${seed}${rg.p.uid}${arr?.seed ?? ''}`)
      body = (
        <g transform={arr?.dx || arr?.dy || arr?.rot ? `translate(${((arr.dx ?? 0) * well.w).toFixed(1)} ${((arr.dy ?? 0) * well.h).toFixed(1)}) rotate(${arr.rot ?? 0} ${(rg.x + rg.w / 2).toFixed(1)} ${(rg.y + rg.h / 2).toFixed(1)})` : undefined}>
          <FoodPieces asset={a} pieces={pieces} shadowId={shadowId} label={food.name} />
        </g>
      )
    } else {
      const w = rg.w * k
      const h = rg.h * k
      const id = `${uid}${rg.p.uid}`
      body = (
        <svg x={rg.x} y={rg.y} width={rg.w} height={rg.h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" overflow="visible">
          <ArtDefs id={id} />
          {renderFood(food.art, { w, h, fill: Math.max(0.3, Math.min(1.15, total / cap)), rand: rng(seed + rg.p.uid), id }, food.color)}
        </svg>
      )
    }
    return (
      <motion.g
        key={rg.p.uid}
        // Food is "set down" into the well: it drops in slightly larger and settles.
        initial={{ opacity: 0, scale: 1.18, y: -well.h * 0.12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ type: 'spring', damping: 17, stiffness: 210 }}
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
      >
        <title>{`${food.name} · ${Math.round(rg.p.grams)} g`}</title>
        {body}
      </motion.g>
    )
  })

  // Baran only between two illustrated (non-photo) foods sharing a well.
  const barans = layered
    ? []
    : regions.slice(1).flatMap((rg, i) => (!asset(rg.p) && !asset(regions[i].p) ? [<Baran key={`b${rg.p.uid}`} a={regions[i]} b={rg} horizontal={horizontal} />] : []))

  return (
    <>
      <AnimatePresence initial={false}>{nodes}</AnimatePresence>
      {barans}
      <AnimatePresence>
        {tops.map((t) => {
          const food = getFood(t.foodId)
          if (!food) return null
          const ta = asset(t)
          if (ta) {
            // Photographed toppings are sprinkled over the middle of the well.
            const r = { x: well.x + well.w * 0.18, y: well.y + well.h * 0.18, w: well.w * 0.64, h: well.h * 0.64 }
            const pieces = arrangePieces({ ...ta, arrange: { mode: 'pieces', ...ta.arrange, layout: 'scatter', pieceGrams: 1, maxPieces: 7, scale: (ta.arrange?.scale ?? 1) * 0.55 } }, r, t.grams, 0.7, `${seed}${t.uid}${t.arrange?.seed ?? ''}`)
            return (
              <motion.g key={t.uid} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <FoodPieces asset={ta} pieces={pieces} shadowId={shadowId} label={food.name} />
              </motion.g>
            )
          }
          return (
            <motion.g key={t.uid} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <svg x={well.x} y={well.y} width={well.w} height={well.h} viewBox={`0 0 ${well.w * k} 100`} preserveAspectRatio="none">
                {overlay(food.art, { w: well.w * k, h: 100, fill: 1, rand: rng(seed + t.uid), id: uid }, t.grams / food.portion)}
              </svg>
            </motion.g>
          )
        })}
      </AnimatePresence>
    </>
  )
})

function TrayDefs({ box, id, W, H }: { box: BoxType; id: string; W: number; H: number }) {
  const s = box.style
  return (
    <defs>
      <FoodShadowFilter id={`${id}-shadow`} strength={s.material === 'glass' ? 0.26 : 0.4} />
      <filter id={`${id}-blur`} x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur stdDeviation={W * 0.009} />
      </filter>
      <linearGradient id={`${id}-shell`} x1="0" y1="0" x2="0.35" y2="1">
        {s.material === 'glass' ? (
          <>
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" />
            <stop offset="1" stopColor="#CFDCD9" stopOpacity="0.7" />
          </>
        ) : (
          <>
            <stop offset="0" stopColor={s.rim} />
            <stop offset="0.55" stopColor={s.shell} />
            <stop offset="1" stopColor={s.shell} />
          </>
        )}
      </linearGradient>
      <radialGradient id={`${id}-floor`} cx="0.5" cy="0.42" r="0.75">
        <stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity={s.material === 'glass' ? 0.06 : s.material === 'plastic' ? 0.2 : 0.16} />
      </radialGradient>
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0.2" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.38" stopColor="#fff" stopOpacity={s.material === 'glass' ? 0.22 : s.material === 'lacquer' ? 0.07 : 0.04} />
        <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      {s.material === 'wood' && (
        <pattern id={`${id}-grain`} width={W} height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(4)">
          <path d={`M0 7 Q${W / 4} 3 ${W / 2} 7 T${W} 7`} stroke="#8B6238" strokeOpacity="0.22" strokeWidth="1.4" fill="none" />
        </pattern>
      )}
      {s.material === 'plastic' && (
        <filter id={`${id}-matte`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.07" />
          </feComponentTransfer>
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      )}
      <clipPath id={`${id}-outer`}>
        <rect x="0" y="0" width={W} height={H} rx={s.radius} />
      </clipPath>
    </defs>
  )
}

export function BentoBox({ box, compartments, placements, labels, activeCompartment, onCompartmentClick, onDropFood, onMovePlacement, interactive = false, showLabels = true, depth = 0, className }: Props) {
  const id = useId().replace(/:/g, '')
  const geo = useMemo(() => trayGeometry(box, compartments), [box, compartments])
  const { W, H } = geo
  const s = box.style
  const glass = s.material === 'glass'
  const wall = W * 0.012 // visible inner wall thickness

  const byWell = useMemo(() => {
    const m = new Map<string, { items: BentoPlacement[]; tops: BentoPlacement[] }>()
    for (const w of geo.wells) m.set(w.comp.id, { items: [], tops: [] })
    for (const p of placements) {
      const slot = m.get(p.compartmentId)
      if (!slot) continue
      ;(isOverlay(getFood(p.foodId)?.group ?? 'carb') ? slot.tops : slot.items).push(p)
    }
    return m
  }, [geo, placements])

  const frame = `${geo.outer}${geo.wells.map((w) => w.d).join('')}`

  return (
    <div className={cx('relative w-full select-none', className)} style={{ aspectRatio: `${W / (H + depth)}` }}>
      {/* contact shadow on the table */}
      <div className="absolute inset-x-[4%] -bottom-[4%] h-[12%] rounded-[50%] bg-charcoal/30 blur-xl" />
      <svg viewBox={`0 0 ${W} ${H + depth}`} className="absolute inset-0 h-full w-full" role="img" aria-label={`${box.name} with ${placements.length} item${placements.length === 1 ? '' : 's'}`}>
        <TrayDefs box={box} id={id} W={W} H={H} />
        {/* 0 · front edge of the tray, seen from slightly above */}
        {depth > 0 && (
          <g>
            <linearGradient id={`${id}-side`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={s.wellEdge} />
              <stop offset="1" stopColor="#2b2d2f" />
            </linearGradient>
            {[1, 0.66, 0.33].map((f) => (
              <path key={f} d={geo.outer} fill={`url(#${id}-side)`} transform={`translate(0 ${depth * f})`} />
            ))}
            <path d={geo.outer} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="2" transform={`translate(0 ${depth})`} />
          </g>
        )}
        {geo.wells.map((w) => (
          <clipPath key={w.comp.id} id={`${id}-clip-${w.comp.id}`}>
            <path d={w.d} />
          </clipPath>
        ))}

        {/* 1 · tray base */}
        <path d={geo.outer} fill={`url(#${id}-shell)`} />
        {s.material === 'wood' && <path d={geo.outer} fill={`url(#${id}-grain)`} />}

        {/* 2 · compartment floors */}
        {geo.wells.map((w) => (
          <g key={w.comp.id}>
            <path d={w.d} fill={s.well} />
            <path d={w.d} fill={`url(#${id}-floor)`} />
          </g>
        ))}

        {/* 3 · food, clipped to its own well */}
        {geo.wells.map((w) => {
          const slot = byWell.get(w.comp.id)!
          return (
            <g key={w.comp.id} clipPath={`url(#${id}-clip-${w.comp.id})`}>
              <WellFood well={w} items={slot.items} tops={slot.tops} seed={box.id + w.comp.id} shadowId={`${id}-shadow`} />
            </g>
          )
        })}

        {/* 4 · wall shading cast onto food and floor */}
        {geo.wells.map((w) => (
          <g key={w.comp.id} clipPath={`url(#${id}-clip-${w.comp.id})`} pointerEvents="none">
            <path d={w.d} fill="none" stroke={glass ? 'rgba(70,100,96,.28)' : 'rgba(0,0,0,.5)'} strokeWidth={wall * 3.2} filter={`url(#${id}-blur)`} transform={`translate(0 ${wall * 0.6})`} />
            <path d={w.d} fill="none" stroke={s.wellEdge} strokeWidth={wall * 1.6} strokeOpacity={glass ? 0.9 : 0.85} />
          </g>
        ))}

        {/* 5 · rim and dividers (drawn above the food) */}
        <path d={frame} fillRule="evenodd" fill={`url(#${id}-shell)`} />
        {s.material === 'wood' && <path d={frame} fillRule="evenodd" fill={`url(#${id}-grain)`} />}
        {s.material === 'plastic' && <path d={frame} fillRule="evenodd" fill="#fff" filter={`url(#${id}-matte)`} />}

        {/* 6 · highlights */}
        <g pointerEvents="none" fill="none">
          {geo.wells.map((w) => (
            <path key={w.comp.id} d={w.d} stroke={glass ? '#ffffff' : 'rgba(255,255,255,.16)'} strokeWidth={glass ? 3 : 2} transform="translate(0 -1.5)" />
          ))}
          <path d={geo.outer} stroke={glass ? '#8FA6A2' : 'rgba(0,0,0,.35)'} strokeWidth={glass ? 3 : 2} />
          <path d={geo.outer} stroke="rgba(255,255,255,.22)" strokeWidth="2" transform={`translate(${W * 0.004} ${W * 0.004}) scale(${1 - 0.008} ${1 - (0.008 * W) / H})`} />
          {glass && <path d={geo.outer} stroke="rgba(255,255,255,.9)" strokeWidth={W * 0.008} transform={`translate(${W * 0.012} ${W * 0.012}) scale(${1 - 0.024} ${1 - (0.024 * W) / H})`} />}
          <rect x="0" y="0" width={W} height={H} fill={`url(#${id}-sheen)`} clipPath={`url(#${id}-outer)`} />
        </g>
      </svg>

      {/* interaction layer */}
      <div className="absolute inset-x-0 top-0" style={{ height: `${(H / (H + depth)) * 100}%` }}>
        {geo.wells.map((w) => {
          const slot = byWell.get(w.comp.id)!
          const empty = !slot.items.length && !slot.tops.length
          const label = labels?.[w.comp.id] ?? w.comp.label
          const active = activeCompartment === w.comp.id
          const total = slot.items.reduce((sum, p) => sum + p.grams, 0)
          const radius = `${(w.r / w.w) * 100}% / ${(w.r / w.h) * 100}%`
          const onDrop = interactive
            ? (e: DragEvent) => {
                e.preventDefault()
                const food = e.dataTransfer.getData('application/x-6ambox-food')
                const move = e.dataTransfer.getData('application/x-6ambox-placement')
                if (food) onDropFood?.(food, w.comp.id)
                else if (move) onMovePlacement?.(move, w.comp.id)
              }
            : undefined
          return (
            <div
              key={w.comp.id}
              data-well={w.comp.id}
              onClick={onCompartmentClick ? () => onCompartmentClick(w.comp.id) : undefined}
              onDragOver={interactive ? (e) => e.preventDefault() : undefined}
              onDrop={onDrop}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={interactive ? `${label} compartment${active ? ' (selected)' : ''}` : undefined}
              onKeyDown={interactive ? (e) => (e.key === 'Enter' || e.key === ' ') && onCompartmentClick?.(w.comp.id) : undefined}
              className={cx('absolute outline-none focus-visible:ring-2 focus-visible:ring-mustard', interactive && 'cursor-pointer')}
              style={{ left: `${(w.x / W) * 100}%`, top: `${(w.y / H) * 100}%`, width: `${(w.w / W) * 100}%`, height: `${(w.h / H) * 100}%`, borderRadius: radius }}
            >
              {empty && (
                <div className={cx('absolute inset-[7%] flex items-center justify-center border-2 border-dashed text-center', glass || s.material === 'wood' || box.id === 'custom' ? 'border-charcoal/20' : 'border-white/25')} style={{ borderRadius: radius }}>
                  <span className={cx('px-1 font-mono text-[9px] uppercase tracking-widest sm:text-[10px]', glass || s.material === 'wood' || box.id === 'custom' ? 'text-charcoal/40' : 'text-white/55')}>{label}</span>
                </div>
              )}
              {showLabels && !empty && (
                <span className="absolute bottom-[6%] left-[6%] z-10 rounded-full bg-charcoal/70 px-1.5 py-px font-mono text-[8.5px] uppercase tracking-wider text-paper">
                  {label}
                  {total > w.comp.capacity * 1.1 && ' · full!'}
                </span>
              )}
              {active && <motion.span layoutId={`active-well-${id}`} className="pointer-events-none absolute inset-0 ring-[3px] ring-tomato ring-inset" style={{ borderRadius: radius }} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}
