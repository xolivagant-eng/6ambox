import { AnimatePresence, motion } from 'framer-motion'
import { useId } from 'react'
import { getFood } from '@/data/foods'
import type { Vessel } from '@/data/breakfast'
import { ArtDefs, isOverlayArt, overlay, renderFood, rng } from '@/components/food/FoodArt'
import { arrangePieces, FoodPieces, FoodShadowFilter } from '@/components/food/FoodComposition'
import { getFoodAsset } from '@/data/foodAssets'

interface Item {
  uid: string
  foodId: string
  grams: number
  role: 'base' | 'topping'
}

function mix(colors: { c: string; w: number }[]) {
  const total = colors.reduce((s, x) => s + x.w, 0) || 1
  const rgb = [0, 0, 0]
  for (const { c, w } of colors) {
    const m = c.replace('#', '')
    for (let i = 0; i < 3; i++) rgb[i] += (parseInt(m.slice(i * 2, i * 2 + 2), 16) * w) / total
  }
  return `rgb(${rgb.map(Math.round).join(',')})`
}

/** Side-on layered jar / glass or top-down bowl / plate, built from the actual ingredients. */
export function BreakfastPreview({ vessel, items, seed }: { vessel: Vessel; items: Item[]; seed: string }) {
  const id = useId().replace(/:/g, '')
  const base = items.filter((i) => i.role === 'base')
  const tops = items.filter((i) => i.role === 'topping')
  const solidTops = tops.filter((t) => !isOverlayArt(getFood(t.foodId)?.art ?? 'generic'))
  const overTops = tops.filter((t) => isOverlayArt(getFood(t.foodId)?.art ?? 'generic'))
  const totalBase = base.reduce((s, i) => s + i.grams, 0)

  if (vessel === 'jar' || vessel === 'glass') {
    const isGlass = vessel === 'glass'
    const x0 = isGlass ? 62 : 52
    const w = isGlass ? 76 : 96
    const bottom = 178
    const maxH = 120
    const fillH = Math.min(maxH, 30 + totalBase / 3.4)
    let y = bottom
    const layers = isGlass
      ? [{ uid: 'blend', color: mix(base.map((b) => ({ c: getFood(b.foodId)?.color ?? '#ccc', w: b.grams }))), h: fillH }]
      : base.map((b) => ({ uid: b.uid, color: getFood(b.foodId)?.color ?? '#ccc', h: (b.grams / (totalBase || 1)) * fillH }))
    return (
      <svg viewBox="0 0 200 200" className="h-full w-full">
        <ArtDefs id={id} />
        <ellipse cx="100" cy="186" rx="66" ry="7" fill="#2A2622" opacity="0.15" />
        <clipPath id={`v-${id}`}>
          {isGlass ? <path d={`M${x0} 40 L${x0 + w} 40 L${x0 + w - 8} ${bottom} Q100 ${bottom + 4} ${x0 + 8} ${bottom} Z`} /> : <rect x={x0} y={46} width={w} height={bottom - 46} rx={12} />}
        </clipPath>
        <g clipPath={`url(#v-${id})`}>
          <rect x="0" y="0" width="200" height="200" fill="#F7F4EC" opacity="0.6" />
          <AnimatePresence>
            {layers.map((l) => {
              y -= l.h
              return <motion.rect key={l.uid} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, y, height: l.h }} exit={{ opacity: 0 }} x={0} width={200} fill={l.color} transition={{ type: 'spring', damping: 20 }} />
            })}
          </AnimatePresence>
          {!isGlass &&
            base.slice(1).map((b, i) => (
              <path key={b.uid} d={`M0 ${bottom - (fillH * (i + 1)) / base.length} q 25 -4 50 0 t 50 0 t 50 0 t 50 0`} stroke="#fff" strokeOpacity="0.25" fill="none" />
            ))}
          {solidTops.map((t, i) => {
            const f = getFood(t.foodId)!
            const h = Math.min(22, 8 + t.grams / 6)
            const ty = bottom - fillH - h * (i + 1) + 6
            return (
              <motion.g key={t.uid} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
                <svg x={x0} y={ty} width={w} height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
                  {renderFood(f.art, { w, h, fill: 1.1, rand: rng(seed + t.uid), id }, f.color)}
                </svg>
              </motion.g>
            )
          })}
          {overTops.map((t) => {
            const f = getFood(t.foodId)!
            return (
              <svg key={t.uid} x={x0} y={bottom - fillH - 14} width={w} height={22} viewBox={`0 0 ${w} 22`} preserveAspectRatio="none">
                {overlay(f.art, { w, h: 22, fill: 1, rand: rng(seed + t.uid), id }, 1)}
              </svg>
            )
          })}
        </g>
        {isGlass ? (
          <>
            <path d={`M${x0} 40 L${x0 + w} 40 L${x0 + w - 8} ${bottom} Q100 ${bottom + 4} ${x0 + 8} ${bottom} Z`} fill="none" stroke="#9FB2AE" strokeWidth="2.5" />
            <rect x="112" y="14" width="6" height="110" rx="3" fill="#B93A26" transform="rotate(12 115 70)" />
            <path d={`M${x0 + 6} 48 L${x0 + 12} ${bottom - 10}`} stroke="#fff" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round" />
          </>
        ) : (
          <>
            <rect x={x0} y={46} width={w} height={bottom - 46} rx={12} fill="none" stroke="#A9BAB6" strokeWidth="2.5" />
            <rect x={x0 - 4} y={30} width={w + 8} height={18} rx={4} fill="#C9A878" />
            {Array.from({ length: 12 }).map((_, i) => (
              <line key={i} x1={x0 + i * ((w + 8) / 12)} y1={30} x2={x0 + i * ((w + 8) / 12)} y2={48} stroke="#A8865A" strokeWidth="0.8" />
            ))}
            <path d={`M${x0 + 8} 56 L${x0 + 8} ${bottom - 12}`} stroke="#fff" strokeOpacity="0.6" strokeWidth="3" strokeLinecap="round" />
          </>
        )}
      </svg>
    )
  }

  // Top-down vessels
  const isBoard = vessel === 'board'
  const R = 64
  const baseW = 92
  const baseH = vessel === 'bowl' ? 92 : 66
  const clusterPos = vessel === 'bowl' ? [[128, 70], [74, 128], [130, 128], [72, 72], [100, 140], [140, 100]] : [[138, 70], [62, 130], [140, 132], [66, 66], [100, 150], [150, 102]]
  return (
    <svg viewBox="0 0 200 200" className="h-full w-full">
      <ArtDefs id={id} />
      <defs>
        <FoodShadowFilter id={`fs-${id}`} strength={0.32} scale={0.3} />
      </defs>
      {isBoard ? (
        <g>
          <rect x="18" y="38" width="170" height="132" rx="22" fill="#2A2622" opacity="0.15" transform="translate(4 6)" />
          <rect x="14" y="34" width="172" height="132" rx="22" fill="#C89A64" />
          {Array.from({ length: 9 }).map((_, i) => (
            <path key={i} d={`M24 ${48 + i * 13} q 80 ${i % 2 ? 4 : -4} 152 0`} stroke="#A97B47" strokeWidth="0.8" fill="none" />
          ))}
          <circle cx="172" cy="100" r="5" fill="#A97B47" />
        </g>
      ) : (
        <g>
          <circle cx="104" cy="106" r={R + 26} fill="#2A2622" opacity="0.15" />
          <circle cx="100" cy="100" r={R + 26} fill={vessel === 'bowl' ? '#E9E1D0' : '#FFFDF8'} stroke="#E2D3BA" />
          <circle cx="100" cy="100" r={R + (vessel === 'bowl' ? 12 : 16)} fill={vessel === 'bowl' ? '#F6F0E4' : '#F8F3E9'} />
          {vessel === 'bowl' && <circle cx="100" cy="100" r={R + 12} fill="none" stroke="#2D4A5A" strokeWidth="2" strokeDasharray="2 5" />}
        </g>
      )}
      <clipPath id={`b-${id}`}>
        {vessel === 'bowl' ? <circle cx="100" cy="100" r={R + 8} /> : <rect x={100 - baseW / 2 - 10} y={100 - baseH / 2 - 10} width={baseW + 20} height={baseH + 20} rx={18} />}
      </clipPath>
      {vessel !== 'bowl' &&
        base.map((b, i) => {
          const f = getFood(b.foodId)
          if (!f) return null
          const pos = [[84, 96], [122, 92], [102, 124], [100, 72]][i % 4]
          const r = Math.min(42, 24 + b.grams / 6)
          return (
            <motion.g key={b.uid} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ transformOrigin: `${pos[0]}px ${pos[1]}px` }}>
              <clipPath id={`p-${id}-${i}`}>
                <path d={`M${pos[0] - r} ${pos[1]} a ${r} ${r * 0.9} 0 1 0 ${r * 2} 0 a ${r} ${r * 0.9} 0 1 0 ${-r * 2} 0`} />
              </clipPath>
              {getFoodAsset(f.id, 'cooked') ? (
                <FoodPieces asset={getFoodAsset(f.id, 'cooked')!} pieces={arrangePieces(getFoodAsset(f.id, 'cooked')!, { x: pos[0] - r, y: pos[1] - r * 0.9, w: r * 2, h: r * 1.8 }, b.grams, 1, seed + b.uid)} shadowId={`fs-${id}`} label={f.name} />
              ) : (
                <g clipPath={`url(#p-${id}-${i})`}>
                  <svg x={pos[0] - r} y={pos[1] - r} width={r * 2} height={r * 2} viewBox={`0 0 ${r * 2} ${r * 2}`}>
                    {renderFood(f.art, { w: r * 2, h: r * 2, fill: 1.15, rand: rng(seed + b.uid), id }, f.color)}
                  </svg>
                </g>
              )}
            </motion.g>
          )
        })}
      <g clipPath={`url(#b-${id})`}>
        <AnimatePresence>
          {base.filter(() => vessel === 'bowl').map((b, i) => {
            const f = getFood(b.foodId)
            if (!f) return null
            const n = base.length
            const bw = vessel === 'bowl' ? 160 : baseW / n
            const bx = vessel === 'bowl' ? 20 + (i * 160) / n : 100 - baseW / 2 + i * bw
            const regionW = vessel === 'bowl' ? 160 / n : bw
            const asset = getFoodAsset(f.id, 'cooked')
            if (asset)
              return (
                <motion.g key={b.uid} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <FoodPieces asset={asset} pieces={arrangePieces(asset, { x: bx - 6, y: 20, w: regionW + 12, h: 160 }, b.grams, Math.min(1.1, 0.6 + b.grams / 200), seed + b.uid)} shadowId={`fs-${id}`} label={f.name} />
                </motion.g>
              )
            return (
              <motion.svg
                key={b.uid}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                x={vessel === 'bowl' ? bx : bx}
                y={vessel === 'bowl' ? 20 : 100 - baseH / 2}
                width={regionW}
                height={vessel === 'bowl' ? 160 : baseH}
                viewBox={`0 0 ${regionW} ${vessel === 'bowl' ? 160 : baseH}`}
                preserveAspectRatio="none"
              >
                {renderFood(f.art, { w: regionW, h: vessel === 'bowl' ? 160 : baseH, fill: Math.min(1.1, 0.6 + b.grams / 200), rand: rng(seed + b.uid), id }, f.color)}
              </motion.svg>
            )
          })}
        </AnimatePresence>
      </g>
      <AnimatePresence>
        {solidTops.map((t, i) => {
          const f = getFood(t.foodId)!
          const [cx, cy] = clusterPos[i % clusterPos.length]
          const r = Math.min(28, 13 + t.grams / 6)
          return (
            <motion.g key={t.uid} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0, opacity: 0 }} transition={{ type: 'spring', damping: 14 }} style={{ transformOrigin: `${cx}px ${cy}px` }}>
              <clipPath id={`t-${id}-${i}`}>
                <circle cx={cx} cy={cy} r={r} />
              </clipPath>
              {getFoodAsset(f.id, 'cooked') ? (
                <FoodPieces asset={getFoodAsset(f.id, 'cooked')!} pieces={arrangePieces(getFoodAsset(f.id, 'cooked')!, { x: cx - r, y: cy - r, w: r * 2, h: r * 2 }, t.grams, 1, seed + t.uid)} shadowId={`fs-${id}`} label={f.name} />
              ) : (
                <g clipPath={`url(#t-${id}-${i})`}>
                  <svg x={cx - r} y={cy - r} width={r * 2} height={r * 2} viewBox={`0 0 ${r * 2} ${r * 2}`}>
                    {renderFood(f.art, { w: r * 2, h: r * 2, fill: 1.1, rand: rng(seed + t.uid), id }, f.color)}
                  </svg>
                </g>
              )}
            </motion.g>
          )
        })}
      </AnimatePresence>
      {overTops.map((t) => {
        const f = getFood(t.foodId)!
        return (
          <svg key={t.uid} x={50} y={55} width={100} height={90} viewBox="0 0 100 90">
            {overlay(f.art, { w: 100, h: 90, fill: 1, rand: rng(seed + t.uid), id }, t.grams / f.portion)}
          </svg>
        )
      })}
      {!isBoard && vessel === 'plate' && (
        <g transform="translate(176 60) rotate(8)">
          <rect x="-3" y="0" width="6" height="90" rx="3" fill="#B8B2A7" />
          <rect x="-6" y="-26" width="12" height="30" rx="6" fill="#CFC9BE" />
        </g>
      )}
    </svg>
  )
}
