import { AnimatePresence, motion, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { getFood } from '@/data/foods'
import { getFoodAsset } from '@/data/foodAssets'

/*
 * The ingredient selector: a turning wooden board with each ingredient photographed in its own
 * small dish. Selecting a step turns the board to that group; scrolling (or the arrows) turns it
 * one dish at a time. Below `xl` the same dishes sit in a horizontal strip.
 */

/** Foods that have a real photograph — only these are offered in the selector. */
export const withPhoto = (foods: string[]) => foods.filter((f) => getFoodAsset(f, 'cooked'))

const SLOT = 25 // degrees between dishes on the board
const R = 345 // radius of the dish ring, px
const BOARD = 445 // board radius, px
const CX = -196 // board centre, relative to the column's left edge

interface DishProps {
  foodId: string
  count: number
  onPick: (foodId: string, from?: HTMLElement) => void
  onRemove: (foodId: string) => void
  size?: number
}

/** One ingredient in a small ceramic dish, with its name tag. */
export function Dish({ foodId, count, onPick, onRemove, size = 96 }: DishProps) {
  const food = getFood(foodId)
  const asset = getFoodAsset(foodId, 'cooked')
  if (!food || !asset) return null
  const kcal = Math.round((food.per100g.kcal * food.portion) / 100)
  return (
    <div className="relative flex w-[124px] flex-col items-center">
      <motion.button
        type="button"
        draggable
        onDragStart={(e) => (e as unknown as DragEvent).dataTransfer.setData('application/x-6ambox-food', foodId)}
        onClick={(e) => onPick(foodId, e.currentTarget)}
        whileHover={{ scale: 1.06, y: -3 }}
        whileTap={{ scale: 0.92 }}
        aria-pressed={count > 0}
        aria-label={`${count ? 'Add more' : 'Add'} ${food.name}`}
        data-dish={foodId}
        className="relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-mustard focus-visible:ring-offset-2"
        style={{ width: size, height: size }}
      >
        {/* ceramic dish */}
        <span className="absolute inset-0 rounded-full shadow-[0_10px_18px_-8px_rgba(30,20,10,.55),0_2px_4px_rgba(30,20,10,.25)]" style={{ background: 'radial-gradient(circle at 38% 32%, #ffffff 0%, #f6f1e8 46%, #e4dccd 72%, #cfc5b3 100%)' }} />
        <span className="absolute inset-[9%] rounded-full" style={{ background: 'radial-gradient(circle at 50% 42%, #fbf8f2 0%, #efe8dc 70%, #e2d9c9 100%)', boxShadow: 'inset 0 2px 5px rgba(60,40,20,.18)' }} />
        {asset.transparent ? (
          <img src={asset.path} alt="" loading="lazy" draggable={false} className="absolute inset-[13%] h-[74%] w-[74%] object-contain drop-shadow-[0_3px_3px_rgba(40,25,10,.35)]" />
        ) : (
          // rice, noodles, yoghurt: a portion heaped into the dish
          <span className="absolute inset-[15%] overflow-hidden rounded-full shadow-[inset_0_-6px_10px_rgba(60,40,20,.25)]">
            <img src={asset.path} alt="" loading="lazy" draggable={false} className="h-full w-full scale-110 object-cover" />
          </span>
        )}
        <AnimatePresence>
          {count > 0 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute -right-1 -top-1 flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-paper bg-tomato px-1 text-[11px] font-semibold text-paper">
              {count > 1 ? `×${count}` : <Check size={14} />}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
      {count > 0 && (
        <button type="button" onClick={() => onRemove(foodId)} aria-label={`Take ${food.name} out`} className="absolute -left-0 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-charcoal/80 text-paper hover:bg-charcoal">
          <X size={12} />
        </button>
      )}
      <span className="mt-1.5 flex max-w-full flex-col items-center rounded-[3px] bg-paper px-2 pb-0.5 pt-0.5 text-charcoal shadow-[0_2px_4px_rgba(30,20,10,.25)]">
        <span className="max-w-full truncate text-[11px] font-semibold uppercase leading-tight tracking-wide">{food.name}</span>
        <span className="font-mono text-[9.5px] leading-tight text-muted">
          {Math.round(food.portion)} g · {kcal} kcal
        </span>
      </span>
    </div>
  )
}

function RingDish({ i, angle, onFocusDish, ...props }: DishProps & { i: number; angle: MotionValue<number>; onFocusDish: (i: number) => void }) {
  const theta = useTransform(angle, (a) => i * SLOT - a)
  const x = useTransform(theta, (t) => CX + R * Math.cos((t * Math.PI) / 180))
  const y = useTransform(theta, (t) => R * Math.sin((t * Math.PI) / 180))
  const opacity = useTransform(theta, (t) => Math.max(0, Math.min(1, 1 - (Math.abs(t) - 40) / 12)))
  const pointerEvents = useTransform(theta, (t) => (Math.abs(t) > 47 ? 'none' : 'auto'))
  const visibility = useTransform(theta, (t) => (Math.abs(t) > 52 ? 'hidden' : 'visible'))
  const zIndex = useTransform(theta, (t) => 100 - Math.round(Math.abs(t)))
  return (
    <motion.div className="absolute left-0 top-[41%]" style={{ x, y, opacity, pointerEvents, visibility, zIndex, translateX: '-50%', translateY: '-50%' }} onFocusCapture={() => onFocusDish(i)}>
      <Dish {...props} />
    </motion.div>
  )
}

interface BoardProps {
  stepKey: string
  stepIndex: number
  foods: string[]
  countOf: (foodId: string) => number
  onPick: (foodId: string, from?: HTMLElement) => void
  onRemove: (foodId: string) => void
}

/** Desktop: the turning board, mostly off the left edge of the stage. */
export function IngredientWheel({ stepKey, stepIndex, foods, countOf, onPick, onRemove }: BoardProps) {
  const n = foods.length
  const start = Math.min((n - 1) / 2, 1.5)
  const [spin, setSpin] = useState(start)
  const angle = useSpring(start * SLOT, { stiffness: 140, damping: 22 })
  const board = useSpring(0, { stiffness: 60, damping: 18 })
  const lastWheel = useRef(0)

  useEffect(() => {
    setSpin(start)
    angle.jump(start * SLOT)
  }, [stepKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => angle.set(spin * SLOT), [spin, angle])
  useEffect(() => board.set(stepIndex * 72 + spin * SLOT), [stepIndex, spin, board])

  const turn = (d: number) => setSpin((s) => Math.max(0, Math.min(n - 1, s + d)))
  const canUp = spin > 0
  const canDown = spin < n - 1

  return (
    <div
      className="absolute inset-y-0 left-0 w-full"
      onWheel={(e) => {
        const now = Date.now()
        if (now - lastWheel.current < 140 || Math.abs(e.deltaY) < 4) return
        lastWheel.current = now
        turn(e.deltaY > 0 ? 1 : -1)
      }}
    >
      {/* the board itself (wood made from concentric grain rings) */}
      <motion.div
        aria-hidden
        className="absolute top-[41%] rounded-full"
        style={{
          left: CX - BOARD,
          width: BOARD * 2,
          height: BOARD * 2,
          marginTop: -BOARD,
          rotate: board,
          background:
            'repeating-radial-gradient(circle at 47% 52%, rgba(120,72,30,.10) 0 2px, rgba(0,0,0,0) 2px 9px, rgba(255,235,200,.08) 9px 11px, rgba(0,0,0,0) 11px 17px), conic-gradient(from 20deg, #d9a86a, #c99258, #e0b478, #c78d50, #d9a86a, #cf9a5e, #d9a86a)',
          boxShadow: '18px 22px 50px -10px rgba(40,10,0,.55), inset 0 0 0 10px rgba(110,60,20,.25), inset 0 0 0 12px rgba(255,230,190,.25)',
        }}
      />
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={stepKey}
          className="absolute inset-0"
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -60 }}
          transition={{ duration: 0.35, ease: [0.3, 0.7, 0.2, 1] }}
        >
          {foods.map((f, i) => (
            <RingDish key={f} i={i} angle={angle} onFocusDish={(k) => setSpin((s) => (Math.abs(k - s) > 1.4 ? Math.max(0, Math.min(n - 1, k - Math.sign(k - s) * 1.5)) : s))} foodId={f} count={countOf(f)} onPick={onPick} onRemove={onRemove} />
          ))}
        </motion.div>
      </AnimatePresence>
      {n > 4 && (
        <div className="absolute left-3 top-[41%] z-[120] flex -translate-y-1/2 flex-col gap-1.5">
          <button type="button" aria-label="Turn the board up" disabled={!canUp} onClick={() => turn(-1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-charcoal shadow transition hover:bg-paper disabled:opacity-30">
            <ChevronUp size={16} />
          </button>
          <span className="text-center font-mono text-[10px] text-paper [text-shadow:0_1px_2px_rgba(0,0,0,.5)]">
            {Math.round(spin) + 1}/{n}
          </span>
          <button type="button" aria-label="Turn the board down" disabled={!canDown} onClick={() => turn(1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-paper/90 text-charcoal shadow transition hover:bg-paper disabled:opacity-30">
            <ChevronDown size={16} />
          </button>
        </div>
      )}
    </div>
  )
}

/** Below `xl`: the same dishes on a wooden shelf that scrolls sideways. */
export function IngredientStrip({ stepKey, foods, countOf, onPick, onRemove }: BoardProps) {
  return (
    <div className="scroll-thin -mx-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={stepKey} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.22 }} className="flex w-max gap-1 rounded-[22px] px-2 pb-3 pt-3" style={{ background: 'linear-gradient(180deg, #d9a86a, #c78d50)', boxShadow: '0 14px 24px -14px rgba(40,10,0,.6), inset 0 -4px 0 rgba(110,60,20,.25)' }}>
          {foods.map((f) => (
            <Dish key={f} foodId={f} count={countOf(f)} onPick={onPick} onRemove={onRemove} size={84} />
          ))}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
