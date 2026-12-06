import { useId, useMemo } from 'react'
import { getFood } from '@/data/foods'
import { ArtDefs, renderFood, rng } from './FoodArt'
import { cx } from '@/utils/format'

/** Round "dish" thumbnail for a single food. */
export function FoodThumb({ foodId, size = 64, className, plate = true, fill = 0.9 }: { foodId?: string; size?: number; className?: string; plate?: boolean; fill?: number }) {
  const food = getFood(foodId)
  const id = useId().replace(/:/g, '')
  const light = food ? luminance(food.color) > 0.72 : false
  const art = useMemo(() => (food ? renderFood(food.art, { w: 72, h: 72, fill, rand: rng(food.id), id }, food.color) : null), [food, fill, id])
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={cx('shrink-0', className)} aria-hidden>
      <ArtDefs id={id} />
      <clipPath id={`c-${id}`}>
        <circle cx="50" cy="50" r="36" />
      </clipPath>
      {plate && (
        <>
          <circle cx="51" cy="53" r="47" fill="#2A2622" opacity="0.08" />
          <circle cx="50" cy="50" r="47" fill="#FFFDF8" stroke="#E2D3BA" strokeWidth="1" />
          <circle cx="50" cy="50" r="38" fill={light ? '#3B3631' : '#F6F0E4'} />
        </>
      )}
      {art ? (
        <g clipPath={`url(#c-${id})`} transform="translate(14 14)">
          {art}
        </g>
      ) : (
        <circle cx="50" cy="50" r="18" fill="#CDB896" />
      )}
    </svg>
  )
}

function luminance(hex: string) {
  const m = hex.replace('#', '')
  if (m.length < 6) return 0.5
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m.slice(i, i + 2), 16) / 255)
  return 0.299 * r + 0.587 * g + 0.114 * b
}
