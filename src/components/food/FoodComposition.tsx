import { memo } from 'react'
import type { AssetArrangement, FoodAsset } from '@/data/foodAssets'
import { rng } from './FoodArt'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Piece {
  x: number
  y: number
  w: number
  h: number
  rot: number
  flip: boolean
}

const DEFAULT_ARRANGE: AssetArrangement = { mode: 'pieces', pieceGrams: 30, maxPieces: 12, scale: 1, rotate: 25 }

/**
 * Lays out copies of a cut-out inside a region so the food looks hand-placed:
 * jittered positions, random rotation and size, natural overlap, back-to-front order.
 * Pure and seeded — the same inputs always give the same arrangement.
 *
 * @param fill how full the region is (≈ grams / capacity), 0.3–1.15
 */
export function arrangePieces(asset: FoodAsset, region: Rect, grams: number, fill: number, seed: string): Piece[] {
  const a = { ...DEFAULT_ARRANGE, ...asset.arrange }
  const rand = rng(seed)
  const ar = asset.width / asset.height
  const f = Math.max(0.3, Math.min(1.1, fill))
  const pieces: Piece[] = []
  const sizeFor = (L: number) => (ar >= 1 ? { w: L, h: L / ar } : { w: L * ar, h: L })

  if (a.mode === 'bed') {
    // A bed of many overlapping copies (rotated at random) so the texture stays crisp and seamless.
    const k = 0.78 + 0.22 * Math.min(1, f)
    const r = { x: region.x + (region.w * (1 - k)) / 2, y: region.y + (region.h * (1 - k)) / 2, w: region.w * k, h: region.h * k }
    let L = Math.min(r.w, r.h) * 0.62 * (a.scale ?? 1)
    // keep the copy count reasonable on long, thin wells
    while ((r.w / (L * 0.4)) * (r.h / (L * 0.4)) > 60) L *= 1.12
    const step = L * 0.4
    const cols = Math.max(1, Math.ceil(r.w / step) + 1)
    const rows = Math.max(1, Math.ceil(r.h / step) + 1)
    const ox = r.x - (cols * step - r.w) / 2
    const oy = r.y - (rows * step - r.h) / 2
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const s = sizeFor(L * (0.92 + rand() * 0.18))
        const cx = ox + (i + 0.5) * step + (rand() - 0.5) * step * 0.45
        const cy = oy + (j + 0.5) * step + (rand() - 0.5) * step * 0.45
        pieces.push({ x: cx - s.w / 2, y: cy - s.h / 2, w: s.w, h: s.h, rot: (rand() - 0.5) * 2 * (a.rotate ?? 180), flip: rand() > 0.5 })
      }
    }
    // shuffle draw order so no grid shows through
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[pieces[i], pieces[j]] = [pieces[j], pieces[i]]
    }
    return pieces
  }

  const n = Math.max(1, Math.min(a.maxPieces ?? 12, Math.round(grams / (a.pieceGrams ?? 30))))
  // Spread pieces over a sub-area that grows with fill, anchored a little off-centre.
  const k = Math.sqrt(Math.min(1, 0.35 + 0.65 * f))
  const r = { x: region.x + region.w * (1 - k) * (0.3 + rand() * 0.4), y: region.y + region.h * (1 - k) * (0.3 + rand() * 0.4), w: region.w * k, h: region.h * k }
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * r.w) / r.h))))
  const rows = Math.ceil(n / cols)
  const cellW = r.w / cols
  const cellH = r.h / rows
  // Each piece is a little bigger than its cell so neighbours overlap naturally.
  const base = Math.min(Math.sqrt(cellW * cellH) * 1.32, Math.min(region.w, region.h) * 0.98) * (a.scale ?? 1)
  for (let idx = 0; idx < n; idx++) {
    const i = idx % cols
    const j = Math.floor(idx / cols)
    // Last row centred when it is short
    const inRow = j === rows - 1 ? n - j * cols : cols
    const offset = ((cols - inRow) * cellW) / 2
    const s = sizeFor(base * (0.86 + rand() * 0.26))
    // Keep most of each piece inside the region so walls never slice food in half.
    const clampX = (v: number) => Math.min(region.x + region.w - s.w * 0.42, Math.max(region.x + s.w * 0.42, v))
    const clampY = (v: number) => Math.min(region.y + region.h - s.h * 0.42, Math.max(region.y + s.h * 0.42, v))
    const cx = s.w * 0.84 > region.w ? region.x + region.w / 2 : clampX(r.x + offset + (i + 0.5) * cellW + (rand() - 0.5) * cellW * 0.55)
    const cy = s.h * 0.84 > region.h ? region.y + region.h / 2 : clampY(r.y + (j + 0.5) * cellH + (rand() - 0.5) * cellH * 0.55)
    pieces.push({ x: cx - s.w / 2, y: cy - s.h / 2, w: s.w, h: s.h, rot: (rand() - 0.5) * 2 * (a.rotate ?? 25), flip: rand() > 0.6 })
  }
  // Back-to-front: pieces lower in the well are drawn last.
  return pieces.sort((p, q) => p.y + p.h - (q.y + q.h))
}

/**
 * SVG group of photographic food pieces. Must be placed inside an <svg> that defines `shadowId`.
 * Beds get a soft underlay in the food's own colour and no per-piece shadow (so copies blend into one surface).
 */
export const FoodPieces = memo(function FoodPieces({ asset, pieces, shadowId, label }: { asset: FoodAsset; pieces: Piece[]; shadowId?: string; label?: string }) {
  const bed = asset.arrange?.mode === 'bed'
  let under: { x: number; y: number; w: number; h: number } | null = null
  if (bed && pieces.length) {
    const xs = pieces.map((p) => p.x + p.w / 2)
    const ys = pieces.map((p) => p.y + p.h / 2)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    under = { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) }
  }
  return (
    <g filter={shadowId && !bed ? `url(#${shadowId})` : undefined} aria-label={label}>
      {under && (
        <rect x={under.x} y={under.y} width={under.w} height={under.h} rx={Math.min(under.w, under.h) * 0.2} fill={asset.tone ?? '#d8cdb8'} filter={shadowId ? `url(#${shadowId})` : undefined} />
      )}
      {pieces.map((p, i) => {
        const cx = p.x + p.w / 2
        const cy = p.y + p.h / 2
        return (
          <image
            key={i}
            href={asset.path}
            x={p.x}
            y={p.y}
            width={p.w}
            height={p.h}
            preserveAspectRatio="xMidYMid meet"
            transform={`rotate(${p.rot.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})${p.flip ? ` translate(${(2 * cx).toFixed(1)} 0) scale(-1 1)` : ''}`}
          />
        )
      })}
    </g>
  )
})

/** Soft contact shadow used under every food piece. */
export function FoodShadowFilter({ id, strength = 0.38, scale = 1 }: { id: string; strength?: number; scale?: number }) {
  return (
    <filter id={id} x="-20%" y="-20%" width="140%" height="150%" colorInterpolationFilters="sRGB">
      <feDropShadow dx="0" dy={3 * scale} stdDeviation={3.5 * scale} floodColor="#1a120c" floodOpacity={strength} />
    </filter>
  )
}
