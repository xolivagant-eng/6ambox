import { useId, useMemo } from 'react'
import { getFood } from '@/data/foods'
import { getFoodAsset } from '@/data/foodAssets'
import { ArtDefs, renderFood, rng } from './FoodArt'
import { cx } from '@/utils/format'

/**
 * Round "dish" thumbnail for a single food.
 * Uses the shared food asset library: `kind="raw"` for groceries/fridge, `kind="cooked"` (default) for meals.
 * Falls back to the illustrated art when no photograph exists yet.
 */
export function FoodThumb({ foodId, size = 64, className, plate = true, fill = 0.9, kind = 'cooked' }: { foodId?: string; size?: number; className?: string; plate?: boolean; fill?: number; kind?: 'raw' | 'cooked' }) {
  const food = getFood(foodId)
  const id = useId().replace(/:/g, '')
  const asset = getFoodAsset(food?.id, kind, kind === 'raw')
  const light = food && !asset ? luminance(food.color) > 0.72 : false
  const art = useMemo(() => (food && !asset ? renderFood(food.art, { w: 72, h: 72, fill, rand: rng(food.id), id }, food.color) : null), [food, fill, id, asset])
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
      {asset ? (
        <>
          <filter id={`s-${id}`} x="-20%" y="-20%" width="140%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#2A2622" floodOpacity="0.3" />
          </filter>
          <image href={asset.path} x={plate ? 17 : 4} y={plate ? 17 : 4} width={plate ? 66 : 92} height={plate ? 66 : 92} preserveAspectRatio="xMidYMid meet" filter={size >= 28 ? `url(#s-${id})` : undefined}>
            <title>{food?.name}</title>
          </image>
        </>
      ) : art ? (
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
