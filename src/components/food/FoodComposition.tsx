import { memo, useId } from 'react'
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

const DEFAULT_ARRANGE: AssetArrangement = { mode: 'pieces', layout: 'pile', pieceGrams: 30, maxPieces: 12, scale: 1, rotate: 25 }

/**
 * Lays out a food inside a region so it looks hand-placed. Pure and seeded — the same inputs
 * always give the same arrangement.
 *
 *  - fill    one organic mound cut from a photo of the food surface (rice, noodles, yoghurt)
 *  - bed     many overlapping copies of a texture cut-out (legacy)
 *  - pieces  separate cut-outs: `row` (fanned line: gyoza, sliced chicken), `pile` (natural
 *            cluster: broccoli, berries), `scatter` (loose, even spread)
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

  if (a.mode === 'fill') {
    // The mound grows with the amount of food; a full well is filled almost to the walls.
    const k = 0.7 + 0.3 * Math.min(1, f)
    const w = region.w * k
    const h = region.h * k
    const dx = (region.w - w) * (0.35 + rand() * 0.3)
    const dy = (region.h - h) * (0.35 + rand() * 0.3)
    return [{ x: region.x + dx, y: region.y + dy, w, h, rot: 0, flip: false }]
  }

  if (a.mode === 'bed') {
    const k = 0.78 + 0.22 * Math.min(1, f)
    const r = { x: region.x + (region.w * (1 - k)) / 2, y: region.y + (region.h * (1 - k)) / 2, w: region.w * k, h: region.h * k }
    let L = Math.min(r.w, r.h) * 0.62 * (a.scale ?? 1)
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
    for (let i = pieces.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[pieces[i], pieces[j]] = [pieces[j], pieces[i]]
    }
    return pieces
  }

  const n = Math.max(1, Math.min(a.maxPieces ?? 12, Math.round(grams / (a.pieceGrams ?? 30))))
  const rot = () => (rand() - 0.5) * 2 * (a.rotate ?? 25)
  // Keep most of each piece inside the region so walls never slice food in half.
  // Big pieces stay fully inside; small ones may tuck a little under their neighbours' edges.
  const clamp = (s: { w: number; h: number }, cx: number, cy: number) => {
    const kx = s.w > region.w * 0.45 ? 0.5 : 0.42
    const ky = s.h > region.h * 0.45 ? 0.5 : 0.42
    return {
      cx: s.w * 2 * kx > region.w ? region.x + region.w / 2 : Math.min(region.x + region.w - s.w * kx, Math.max(region.x + s.w * kx, cx)),
      cy: s.h * 2 * ky > region.h ? region.y + region.h / 2 : Math.min(region.y + region.h - s.h * ky, Math.max(region.y + s.h * ky, cy)),
    }
  }
  const push = (s: { w: number; h: number }, cx: number, cy: number, r: number) => {
    const c = clamp(s, cx, cy)
    pieces.push({ x: c.cx - s.w / 2, y: c.cy - s.h / 2, w: s.w, h: s.h, rot: r, flip: rand() > 0.6 })
  }
  const horizontal = region.w >= region.h
  const long = horizontal ? region.w : region.h
  const short = horizontal ? region.h : region.w

  if (a.layout === 'row') {
    // A fanned line along the long side, each piece tucked against the next — gyoza, tamagoyaki, sliced chicken.
    const size = Math.min(short * 0.92, (long * (0.6 + 0.4 * Math.min(1, f))) / Math.max(1, 1 + (n - 1) * 0.62)) * (a.scale ?? 1)
    const span = size * (1 + (n - 1) * 0.62)
    const start = Math.max(0, long - span) * (0.3 + rand() * 0.4)
    const tilt = (rand() - 0.5) * 10
    for (let i = 0; i < n; i++) {
      // pieces are laid along the long side; rotate them 90° in tall wells
      const s0 = sizeFor(size * (0.94 + rand() * 0.1))
      const s = horizontal ? s0 : s0
      const along = start + size / 2 + i * size * 0.62
      const across = short / 2 + (rand() - 0.5) * short * 0.08
      const [cx, cy] = horizontal ? [region.x + along, region.y + across] : [region.x + across, region.y + along]
      push(s, cx, cy, tilt + rot() * 0.4 + (horizontal ? 0 : 90))
    }
    return pieces
  }

  if (a.layout === 'pile') {
    // A natural cluster: sunflower spiral around an off-centre point, larger pieces near the middle.
    const area = region.w * region.h * (0.32 + 0.6 * Math.min(1, f))
    const base = Math.min(Math.sqrt(area / n) * 1.25, short * 0.9) * (a.scale ?? 1)
    const cx0 = region.x + region.w * (0.42 + rand() * 0.16)
    const cy0 = region.y + region.h * (0.42 + rand() * 0.16)
    const spread = Math.sqrt(area / Math.PI)
    const sx = Math.sqrt(region.w / region.h)
    const golden = Math.PI * (3 - Math.sqrt(5))
    const phase = rand() * Math.PI * 2
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : Math.sqrt((i + 0.5) / n)
      const ang = phase + i * golden
      const rr = t * spread * (0.85 + rand() * 0.3)
      const s = sizeFor(base * (1.08 - t * 0.2) * (0.88 + rand() * 0.24))
      push(s, cx0 + Math.cos(ang) * rr * sx, cy0 + (Math.sin(ang) * rr) / sx, rot())
    }
    return pieces.sort((p, q) => p.y + p.h - (q.y + q.h))
  }

  // scatter: jittered grid over a sub-area that grows with fill
  const k = Math.sqrt(Math.min(1, 0.35 + 0.65 * f))
  const r = { x: region.x + region.w * (1 - k) * (0.3 + rand() * 0.4), y: region.y + region.h * (1 - k) * (0.3 + rand() * 0.4), w: region.w * k, h: region.h * k }
  const cols = Math.max(1, Math.min(n, Math.round(Math.sqrt((n * r.w) / r.h))))
  const rows = Math.ceil(n / cols)
  const cellW = r.w / cols
  const cellH = r.h / rows
  const base = Math.min(Math.sqrt(cellW * cellH) * 1.32, Math.min(region.w, region.h) * 0.98) * (a.scale ?? 1)
  for (let idx = 0; idx < n; idx++) {
    const i = idx % cols
    const j = Math.floor(idx / cols)
    const inRow = j === rows - 1 ? n - j * cols : cols
    const offset = ((cols - inRow) * cellW) / 2
    const s = sizeFor(base * (0.86 + rand() * 0.26))
    push(s, r.x + offset + (i + 0.5) * cellW + (rand() - 0.5) * cellW * 0.55, r.y + (j + 0.5) * cellH + (rand() - 0.5) * cellH * 0.55, rot())
  }
  return pieces.sort((p, q) => p.y + p.h - (q.y + q.h))
}

/** Organic mound outline inside a rect: a rounded rectangle whose edge wobbles gently. */
function moundPath(r: Rect, seed: string): string {
  const rand = rng(seed + 'mound')
  const N = 40
  const hw = r.w / 2
  const hh = r.h / 2
  const cx = r.x + hw
  const cy = r.y + hh
  const e = 0.28 // superellipse exponent: small = boxy, 1 = ellipse
  const waves = [rand() * 6.28, rand() * 6.28, 3 + Math.floor(rand() * 3), 6 + Math.floor(rand() * 3)]
  const pts: [number, number][] = []
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    const wob = 1 - 0.022 * (Math.sin(t * waves[2] + waves[0]) + 0.6 * Math.sin(t * waves[3] + waves[1])) - rand() * 0.012
    pts.push([cx + Math.sign(c) * Math.pow(Math.abs(c), e) * hw * wob, cy + Math.sign(s) * Math.pow(Math.abs(s), e) * hh * wob])
  }
  // Closed Catmull-Rom → cubic Bézier
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % N]
    const p3 = pts[(i + 2) % N]
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d + 'Z'
}

/** A mound of food: one photo of the food surface, scaled to cover the mound and clipped to its organic outline. */
function FoodFill({ asset, rect, label }: { asset: FoodAsset; rect: Rect; label?: string }) {
  const uid = useId().replace(/:/g, '')
  const d = moundPath(rect, `${asset.id}${Math.round(rect.w)}`)
  const short = Math.min(rect.w, rect.h)
  // tile ≥ 1: one photo scaled to cover the mound. tile < 1: a seamless tile repeated at that
  // fraction of the mound's short side, so small grains (rice) keep a realistic size.
  const t = asset.arrange?.tile ?? 1
  const cover = Math.max(rect.w / asset.width, rect.h / asset.height) * Math.max(1, t)
  const iw = asset.width * cover
  const ih = asset.height * cover
  const tiles: { x: number; y: number; w: number; h: number }[] = []
  if (t < 1) {
    const tw = short * t
    const tH = (tw * asset.height) / asset.width
    for (let y = rect.y; y < rect.y + rect.h; y += tH - 0.6) for (let x = rect.x; x < rect.x + rect.w; x += tw - 0.6) tiles.push({ x, y, w: tw, h: tH })
  }
  return (
    <g aria-label={label}>
      <defs>
        <radialGradient id={`v${uid}`} cx="0.42" cy="0.36" r="0.78">
          <stop offset="0" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#2a1c10" stopOpacity="0.26" />
        </radialGradient>
        <filter id={`b${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={short * 0.025} />
        </filter>
        <clipPath id={`c${uid}`}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill="#1a120c" opacity="0.45" filter={`url(#b${uid})`} transform={`translate(0 ${short * 0.02})`} />
      <g clipPath={`url(#c${uid})`}>
        <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill={asset.tone ?? '#e8e0d0'} />
        {tiles.length ? (
          tiles.map((tl, i) => <image key={i} href={asset.path} x={tl.x} y={tl.y} width={tl.w} height={tl.h} preserveAspectRatio="none" />)
        ) : (
          <image href={asset.path} x={rect.x + (rect.w - iw) / 2} y={rect.y + (rect.h - ih) / 2} width={iw} height={ih} preserveAspectRatio="none" />
        )}
        <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill={`url(#v${uid})`} />
        <path d={d} fill="none" stroke="#2a1c10" strokeOpacity="0.3" strokeWidth={short * 0.05} filter={`url(#b${uid})`} />
      </g>
    </g>
  )
}

/**
 * SVG group of photographic food. Must be placed inside an <svg> that defines `shadowId`.
 * `fill` assets render as one textured mound; beds get a soft underlay and no per-piece shadow.
 */
export const FoodPieces = memo(function FoodPieces({ asset, pieces, shadowId, label }: { asset: FoodAsset; pieces: Piece[]; shadowId?: string; label?: string }) {
  if (asset.arrange?.mode === 'fill' && pieces[0]) return <FoodFill asset={asset} rect={pieces[0]} label={label} />
  const bed = asset.arrange?.mode === 'bed'
  let under: Rect | null = null
  if (bed && pieces.length) {
    const xs = pieces.map((p) => p.x + p.w / 2)
    const ys = pieces.map((p) => p.y + p.h / 2)
    const x0 = Math.min(...xs)
    const x1 = Math.max(...xs)
    const y0 = Math.min(...ys)
    const y1 = Math.max(...ys)
    under = { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) }
  }
  return (
    <g filter={shadowId && !bed ? `url(#${shadowId})` : undefined} aria-label={label}>
      {under && <rect x={under.x} y={under.y} width={under.w} height={under.h} rx={Math.min(under.w, under.h) * 0.2} fill={asset.tone ?? '#d8cdb8'} filter={shadowId ? `url(#${shadowId})` : undefined} />}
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

/** Soft contact shadow under every food piece: a tight dark core plus a wider ambient falloff. */
export function FoodShadowFilter({ id, strength = 0.38, scale = 1 }: { id: string; strength?: number; scale?: number }) {
  return (
    <filter id={id} x="-25%" y="-25%" width="150%" height="160%" colorInterpolationFilters="sRGB">
      <feDropShadow dx="0" dy={1.5 * scale} stdDeviation={1.4 * scale} floodColor="#120c08" floodOpacity={strength * 0.9} result="core" />
      <feDropShadow in="core" dx="0" dy={4 * scale} stdDeviation={6 * scale} floodColor="#1a120c" floodOpacity={strength * 0.45} />
    </filter>
  )
}
