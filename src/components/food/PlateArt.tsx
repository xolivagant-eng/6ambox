import { useId, useMemo } from 'react'
import { getFood } from '@/data/foods'
import { ArtDefs, isOverlayArt, overlay, renderFood, rng } from './FoodArt'
import { arrangePieces, FoodPieces, FoodShadowFilter } from './FoodComposition'
import { getFoodAsset } from '@/data/foodAssets'
import { cx } from '@/utils/format'

const PLATES = [
  { rim: '#FFFDF8', well: '#F3ECDF', edge: '#E2D3BA' },
  { rim: '#2F3A40', well: '#3C484F', edge: '#1F282D' },
  { rim: '#E9E1D0', well: '#F7F1E4', edge: '#CDB896' },
  { rim: '#8C3A26', well: '#F4ECDF', edge: '#6E2A1A' },
]

/**
 * Editorial "food photograph" composed from the dish's real ingredients:
 * a plate on linen, ingredients arranged in wedges, sauces & toppings scattered on top.
 * Foods with a cooked photo cut-out from the asset library are placed as real food; the rest are illustrated.
 */
export function PlateArt({ foods, seed, className, photo, alt }: { foods: string[]; seed: string; className?: string; photo?: string; alt?: string }) {
  const id = useId().replace(/:/g, '')
  const content = useMemo(() => {
    const rand = rng(seed)
    const solid = foods.map(getFood).filter((f): f is NonNullable<typeof f> => !!f && !isOverlayArt(f.art)).slice(0, 5)
    const tops = foods.map(getFood).filter((f): f is NonNullable<typeof f> => !!f && isOverlayArt(f.art)).slice(0, 2)
    return { rand, solid, tops, plate: PLATES[Math.floor(rand() * PLATES.length)], rot: rand() * 360 }
  }, [foods, seed])

  if (photo) return <img src={photo} alt={alt ?? ''} className={cx('h-full w-full object-cover', className)} />

  const { solid, tops, plate, rot } = content
  const n = Math.max(1, solid.length)
  const R = 34
  return (
    <svg viewBox="0 0 160 120" className={cx('h-full w-full', className)} preserveAspectRatio="xMidYMid slice" role="img" aria-label={alt}>
      <ArtDefs id={id} />
      <defs>
        <pattern id={`linen-${id}`} width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="4" fill="#EBDFCB" />
          <path d="M0 0.5H4M0.5 0V4" stroke="#DCCDB3" strokeWidth="0.4" />
        </pattern>
        <FoodShadowFilter id={`fs-${id}`} strength={0.35} scale={0.18} />
        <clipPath id={`well-${id}`}>
          <circle r="39" />
        </clipPath>
        <radialGradient id={`light-${id}`} cx="30%" cy="20%" r="90%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.12" />
        </radialGradient>
      </defs>
      <rect width="160" height="120" fill={`url(#linen-${id})`} />
      <rect x="112" y="-4" width="40" height="130" fill="#B93A26" opacity="0.14" transform="rotate(12 130 60)" />
      <g transform="translate(66 64)">
        <ellipse cx="3" cy="5" rx="50" ry="49" fill="#2A2622" opacity="0.18" />
        <circle r="48" fill={plate.rim} stroke={plate.edge} strokeWidth="0.8" />
        <circle r="38" fill={plate.well} />
        <g transform={`rotate(${rot})`}>
          {solid.map((f, i) => {
            const a0 = (i / n) * Math.PI * 2
            const a1 = ((i + 1) / n) * Math.PI * 2
            const path = n === 1 ? `M${-R} 0 a ${R} ${R} 0 1 0 ${R * 2} 0 a ${R} ${R} 0 1 0 ${-R * 2} 0` : `M0 0 L${Math.cos(a0) * R} ${Math.sin(a0) * R} A ${R} ${R} 0 0 1 ${Math.cos(a1) * R} ${Math.sin(a1) * R} Z`
            const asset = getFoodAsset(f.id, 'cooked')
            if (asset) {
              const bed = asset.arrange?.mode === 'bed'
              const mid = (a0 + a1) / 2
              const c = n === 1 ? { x: 0, y: 0 } : { x: Math.cos(mid) * R * 0.52, y: Math.sin(mid) * R * 0.52 }
              const size = n === 1 ? R * 1.7 : R * (n <= 2 ? 1.25 : 1.0)
              const region = bed ? { x: -R, y: -R, w: R * 2, h: R * 2 } : { x: c.x - size / 2, y: c.y - size / 2, w: size, h: size }
              const pieces = arrangePieces(asset, region, f.portion, bed ? 1 : 0.85, seed + f.id)
              return (
                <g key={f.id + i}>
                  <clipPath id={`w-${id}-${i}`}>
                    <path d={path} />
                  </clipPath>
                  <g clipPath={bed ? `url(#w-${id}-${i})` : `url(#well-${id})`}>
                    <FoodPieces asset={asset} pieces={pieces} shadowId={`fs-${id}`} label={f.name} />
                  </g>
                </g>
              )
            }
            return (
              <g key={f.id + i}>
                <clipPath id={`w-${id}-${i}`}>
                  <path d={path} />
                </clipPath>
                <g clipPath={`url(#w-${id}-${i})`}>
                  <rect x={-R} y={-R} width={R * 2} height={R * 2} fill={f.color} opacity={0.35} />
                  <g transform={`translate(${-R} ${-R})`}>{renderFood(f.art, { w: R * 2, h: R * 2, fill: 1, rand: rng(seed + f.id), id }, f.color)}</g>
                </g>
              </g>
            )
          })}
          {tops.map((t) => (
            <g key={t.id} transform={`translate(${-R * 0.8} ${-R * 0.8})`}>
              {overlay(t.art, { w: R * 1.6, h: R * 1.6, fill: 0.8, rand: rng(seed + t.id), id }, 0.8)}
            </g>
          ))}
        </g>
        <circle r="48" fill={`url(#light-${id})`} />
      </g>
      <g transform="translate(130 30) rotate(-28)">
        <rect x="-2" y="-30" width="4" height="74" rx="2" fill="#7A5A3A" />
        <rect x="6" y="-30" width="4" height="74" rx="2" fill="#7A5A3A" />
      </g>
    </svg>
  )
}
