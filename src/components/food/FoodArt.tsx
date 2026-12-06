import type { ReactNode } from 'react'
import type { ArtKind } from '@/types'

/**
 * Procedural top-down food illustrations.
 * Every renderer fills a w × h area (SVG user units) with pieces of food. The seed keeps a
 * compartment stable between renders, and `fill` (0–1.2) controls how full it looks — so the
 * bento preview visibly grows and shrinks as quantities change.
 */

export interface ArtCtx {
  w: number
  h: number
  fill: number
  rand: () => number
  id: string
}

export function rng(seedStr: string) {
  let h = 1779033703 ^ seedStr.length
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  let a = h >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Spot {
  x: number
  y: number
  s: number
  r: number
  i: number
}

/** Jittered grid of spots covering the area; piece size `size`, density scaled by fill. */
function spots(c: ArtCtx, size: number, density = 1, jitter = 0.35): Spot[] {
  const f = Math.max(0.2, Math.min(1.15, c.fill))
  const cell = size / Math.sqrt(Math.max(0.15, f * density))
  const cols = Math.max(1, Math.round(c.w / cell))
  const rows = Math.max(1, Math.round(c.h / cell))
  const cw = c.w / cols
  const ch = c.h / rows
  const out: Spot[] = []
  let i = 0
  for (let r = 0; r < rows; r++)
    for (let q = 0; q < cols; q++) {
      const x = (q + 0.5 + (c.rand() - 0.5) * jitter * 2) * cw
      const y = (r + 0.5 + (c.rand() - 0.5) * jitter * 2) * ch
      out.push({ x, y, s: size * (0.85 + c.rand() * 0.3), r: c.rand() * 360, i: i++ })
    }
  // Shuffle so overlapping pieces look natural
  for (let k = out.length - 1; k > 0; k--) {
    const j = Math.floor(c.rand() * (k + 1))
    ;[out[k], out[j]] = [out[j], out[k]]
  }
  return out
}

/** A soft bed (rice, oats, yoghurt…) sized by fill. */
const bedScale = (fill: number) => 0.72 + 0.28 * Math.max(0, Math.min(1, fill))

function bed(c: ArtCtx, color: string, shade: string, key = 'bed'): ReactNode {
  const f = bedScale(c.fill)
  const ix = (c.w * (1 - f)) / 2
  const iy = (c.h * (1 - f)) / 2
  const rx = Math.min(c.w, c.h) * 0.18
  return (
    <g key={key}>
      <rect x={ix} y={iy} width={c.w - ix * 2} height={c.h - iy * 2} rx={rx} fill={color} />
      <rect x={ix} y={iy} width={c.w - ix * 2} height={c.h - iy * 2} rx={rx} fill={`url(#heap-${c.id})`} opacity={0.6} />
      <rect x={ix + 1} y={iy + 1} width={c.w - ix * 2 - 2} height={c.h - iy * 2 - 2} rx={rx} fill="none" stroke={shade} strokeOpacity={0.35} strokeWidth={1.2} />
    </g>
  )
}

const inBed = (c: ArtCtx, s: Spot) => {
  const f = bedScale(c.fill)
  const ix = (c.w * (1 - f)) / 2 + 2
  const iy = (c.h * (1 - f)) / 2 + 2
  return s.x > ix && s.x < c.w - ix && s.y > iy && s.y < c.h - iy
}

type Renderer = (c: ArtCtx) => ReactNode

const grains = (base: string, grain: string, stroke: string, size = 2.6): Renderer => (c) => [
  bed(c, base, stroke),
  ...spots({ ...c, fill: 1 }, size, 1, 0.5)
    .filter((s) => inBed(c, s))
    .map((s) => <ellipse key={s.i} cx={s.x} cy={s.y} rx={s.s * 0.42} ry={s.s * 0.2} transform={`rotate(${s.r} ${s.x} ${s.y})`} fill={grain} stroke={stroke} strokeWidth={0.25} strokeOpacity={0.5} />),
]

const R: Partial<Record<ArtKind, Renderer>> = {
  rice: grains('#F4EEE1', '#FFFDF8', '#CFC5B2'),
  brownrice: grains('#C9A877', '#D9BC8E', '#8C6A3F'),
  barley: grains('#DCC8A0', '#EADBB9', '#A88D5E', 3.2),
  oatmeal: (c) => [
    bed(c, '#E6D4AE', '#B79C6C'),
    ...spots({ ...c, fill: 1 }, 5, 1, 0.5)
      .filter((s) => inBed(c, s))
      .map((s) => <ellipse key={s.i} cx={s.x} cy={s.y} rx={s.s * 0.38} ry={s.s * 0.26} transform={`rotate(${s.r} ${s.x} ${s.y})`} fill="#F2E5C6" stroke="#B89D6B" strokeWidth={0.4} />),
  ],
  noodles: (c) => noodleRenderer(c, '#C3A57C', '#A2845C', '#8E7049'),
  pasta: (c) => noodleRenderer(c, '#D9B171', '#C79A55', '#9F7436'),
  bread: (c) => spots(c, 30, 0.85, 0.2).map((s) => breadSlice(s, '#F0D9A8', '#B97B3C', '#E4C38A')),
  wholewheat: (c) => spots(c, 30, 0.85, 0.2).map((s) => breadSlice(s, '#C9925C', '#7A4A23', '#B07A45', true)),
  sweetpotato: (c) =>
    spots(c, 18, 0.9).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#6B3A4A" />
        <circle cx={s.x} cy={s.y} r={s.s / 2 - 1.6} fill="#EA8A3F" />
        <circle cx={s.x - s.s * 0.1} cy={s.y - s.s * 0.1} r={s.s * 0.22} fill="#F4A867" opacity={0.7} />
      </g>
    )),
  pancake: (c) =>
    spots(c, 32, 0.8, 0.15).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#C98A3C" />
        <circle cx={s.x} cy={s.y} r={s.s / 2 - 2} fill="#E6B46A" />
        <circle cx={s.x - 3} cy={s.y - 3} r={s.s * 0.18} fill="#F0C886" opacity={0.8} />
      </g>
    )),
  bananabread: (c) =>
    spots(c, 30, 0.8, 0.15).map((s) => (
      <g key={s.i} transform={`rotate(${(s.r % 30) - 15} ${s.x} ${s.y})`}>
        <rect x={s.x - s.s / 2} y={s.y - s.s * 0.32} width={s.s} height={s.s * 0.64} rx={3} fill="#5F3A1C" />
        <rect x={s.x - s.s / 2 + 2} y={s.y - s.s * 0.32 + 2} width={s.s - 4} height={s.s * 0.64 - 4} rx={2} fill="#B98351" />
        {[0, 1, 2, 3].map((k) => (
          <circle key={k} cx={s.x - s.s * 0.3 + k * s.s * 0.2} cy={s.y + ((k % 2) - 0.5) * 4} r={1.1} fill="#4A2C14" />
        ))}
      </g>
    )),
  granola: (c) =>
    spots(c, 6, 1.2, 0.5).map((s) => (
      <path key={s.i} d={blob(s.x, s.y, s.s * 0.45, c.rand)} fill={s.i % 3 ? '#C48A45' : '#A86E2E'} stroke="#7E4F1E" strokeWidth={0.3} />
    )),
  teriyaki: (c) =>
    spots(c, 16, 1, 0.3).map((s) => (
      <g key={s.i}>
        <path d={blob(s.x, s.y, s.s * 0.52, c.rand)} fill="#6E3415" />
        <path d={blob(s.x - 1, s.y - 1, s.s * 0.4, c.rand)} fill="#8F4A1F" />
        <ellipse cx={s.x - s.s * 0.15} cy={s.y - s.s * 0.18} rx={s.s * 0.16} ry={s.s * 0.06} fill="#F2C38E" opacity={0.55} transform={`rotate(-25 ${s.x} ${s.y})`} />
      </g>
    )),
  chicken: (c) =>
    spots(c, 20, 0.9, 0.25).map((s) => (
      <g key={s.i} transform={`rotate(${(s.r % 40) - 20} ${s.x} ${s.y})`}>
        <rect x={s.x - s.s * 0.5} y={s.y - s.s * 0.28} width={s.s} height={s.s * 0.56} rx={s.s * 0.18} fill="#E7C08F" />
        <rect x={s.x - s.s * 0.5} y={s.y - s.s * 0.28} width={s.s} height={s.s * 0.56} rx={s.s * 0.18} fill="none" stroke="#C08C55" strokeWidth={0.8} />
        {[-0.25, 0, 0.25].map((k) => (
          <line key={k} x1={s.x + k * s.s - 3} y1={s.y - s.s * 0.22} x2={s.x + k * s.s + 3} y2={s.y + s.s * 0.22} stroke="#7A4A22" strokeWidth={1.3} strokeLinecap="round" opacity={0.8} />
        ))}
      </g>
    )),
  salmon: (c) =>
    spots(c, 26, 0.85, 0.2).map((s) => (
      <g key={s.i} transform={`rotate(${(s.r % 30) - 15} ${s.x} ${s.y})`}>
        <rect x={s.x - s.s * 0.5} y={s.y - s.s * 0.32} width={s.s} height={s.s * 0.64} rx={s.s * 0.14} fill="#EE8A60" />
        <rect x={s.x - s.s * 0.5} y={s.y + s.s * 0.2} width={s.s} height={s.s * 0.12} rx={2} fill="#9A9890" />
        {[-0.3, -0.1, 0.1, 0.3].map((k) => (
          <path key={k} d={`M${s.x + k * s.s - 3} ${s.y - s.s * 0.3} q 4 ${s.s * 0.25} 0 ${s.s * 0.5}`} stroke="#FBD3BD" strokeWidth={1.1} fill="none" />
        ))}
        <line x1={s.x - s.s * 0.4} y1={s.y - s.s * 0.05} x2={s.x + s.s * 0.4} y2={s.y - s.s * 0.05} stroke="#B65A36" strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />
      </g>
    )),
  shrimp: (c) =>
    spots(c, 14, 1, 0.3).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s * 0.4} ${s.y} a ${s.s * 0.4} ${s.s * 0.4} 0 1 1 ${s.s * 0.4} ${s.s * 0.4}`} stroke="#F08C63" strokeWidth={s.s * 0.28} fill="none" strokeLinecap="round" />
        <path d={`M${s.x - s.s * 0.4} ${s.y} a ${s.s * 0.4} ${s.s * 0.4} 0 1 1 ${s.s * 0.4} ${s.s * 0.4}`} stroke="#FAD0B8" strokeWidth={0.7} strokeDasharray="2 2.4" fill="none" />
        <path d={`M${s.x} ${s.y + s.s * 0.4} l -3 3 l 4 0 z`} fill="#D8562E" />
      </g>
    )),
  beef: (c) =>
    spots(c, 18, 1.05, 0.3).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s * 0.5} ${s.y} q ${s.s * 0.25} -${s.s * 0.35} ${s.s * 0.5} 0 t ${s.s * 0.5} 0 l 0 ${s.s * 0.3} q -${s.s * 0.25} ${s.s * 0.3} -${s.s * 0.5} 0 t -${s.s * 0.5} 0 z`} fill="#5B2B1B" />
        <path d={`M${s.x - s.s * 0.4} ${s.y + 2} q ${s.s * 0.2} -${s.s * 0.2} ${s.s * 0.4} 0`} stroke="#A0614A" strokeWidth={0.8} fill="none" />
      </g>
    )),
  tofu: (c) =>
    spots(c, 13, 0.95, 0.12).map((s) => (
      <g key={s.i} transform={`rotate(${(s.r % 16) - 8} ${s.x} ${s.y})`}>
        <rect x={s.x - s.s / 2} y={s.y - s.s / 2} width={s.s} height={s.s} rx={1.6} fill="#D9B56E" />
        <rect x={s.x - s.s / 2 + 1.2} y={s.y - s.s / 2 + 1.2} width={s.s - 2.4} height={s.s - 2.4} rx={1.2} fill="#F7F1DE" />
      </g>
    )),
  egg: (c) =>
    spots(c, 22, 0.75, 0.2).map((s) => (
      <g key={s.i} transform={`rotate(${s.r % 90} ${s.x} ${s.y})`}>
        <ellipse cx={s.x} cy={s.y} rx={s.s * 0.48} ry={s.s * 0.36} fill="#FFFDF6" stroke="#E6DCC6" strokeWidth={0.6} />
        <circle cx={s.x} cy={s.y} r={s.s * 0.2} fill="#F4B526" />
        <circle cx={s.x - 1} cy={s.y - 1} r={s.s * 0.08} fill="#FAD36B" />
      </g>
    )),
  scrambled: (c) =>
    spots(c, 12, 1.2, 0.5).map((s) => <path key={s.i} d={blob(s.x, s.y, s.s * 0.55, c.rand)} fill={s.i % 2 ? '#F6D35C' : '#F2C640'} stroke="#E0A82A" strokeWidth={0.4} />),
  smokedsalmon: (c) =>
    spots(c, 20, 0.95, 0.3).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s / 2} ${s.y} q ${s.s / 4} -${s.s / 2} ${s.s / 2} 0 t ${s.s / 2} 0 q -${s.s / 4} ${s.s / 3} -${s.s / 2} 0 t -${s.s / 2} 0`} fill="#F09272" />
        <path d={`M${s.x - s.s / 3} ${s.y - 1} q ${s.s / 6} -${s.s / 4} ${s.s / 3} 0`} stroke="#FFD2C0" strokeWidth={0.8} fill="none" />
      </g>
    )),
  cod: (c) =>
    spots(c, 22, 0.85, 0.2).map((s) => (
      <g key={s.i}>
        <rect x={s.x - s.s / 2} y={s.y - s.s * 0.35} width={s.s} height={s.s * 0.7} rx={s.s * 0.2} fill="#FBF8F1" stroke="#E5DCCB" strokeWidth={0.7} />
        <path d={`M${s.x - s.s / 3} ${s.y - s.s * 0.3} q 3 ${s.s * 0.3} 0 ${s.s * 0.6} M${s.x} ${s.y - s.s * 0.3} q 3 ${s.s * 0.3} 0 ${s.s * 0.6} M${s.x + s.s / 3} ${s.y - s.s * 0.3} q 3 ${s.s * 0.3} 0 ${s.s * 0.6}`} stroke="#E2D6C0" strokeWidth={0.8} fill="none" />
        <ellipse cx={s.x} cy={s.y - s.s * 0.2} rx={s.s * 0.3} ry={s.s * 0.06} fill="#E9C28A" opacity={0.6} />
      </g>
    )),
  lentils: (c) => [bed(c, '#8E6034', '#5B3A1C'), ...spots({ ...c, fill: 1 }, 3.4, 1, 0.5).filter((s) => inBed(c, s)).map((s) => <circle key={s.i} cx={s.x} cy={s.y} r={s.s * 0.36} fill={s.i % 3 ? '#A9733F' : '#7D5027'} />)],
  chickpeas: (c) =>
    spots(c, 8, 1, 0.35).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#E0B676" stroke="#B98A45" strokeWidth={0.5} />
        <path d={`M${s.x - s.s * 0.15} ${s.y - s.s * 0.35} q ${s.s * 0.25} ${s.s * 0.35} 0 ${s.s * 0.7}`} stroke="#B98A45" strokeWidth={0.6} fill="none" />
      </g>
    )),
  cheese: (c) => spots(c, 10, 0.9, 0.2).map((s) => <rect key={s.i} x={s.x - s.s / 2} y={s.y - s.s / 2} width={s.s} height={s.s} rx={1} fill="#F3B43F" stroke="#D18F1E" strokeWidth={0.6} transform={`rotate(${s.r % 20} ${s.x} ${s.y})`} />),

  broccoli: (c) =>
    spots(c, 16, 1, 0.3).map((s) => (
      <g key={s.i}>
        <rect x={s.x - 1.6} y={s.y} width={3.2} height={s.s * 0.45} rx={1.2} fill="#9DBB6A" />
        {[0, 72, 144, 216, 288].map((a) => (
          <circle key={a} cx={s.x + Math.cos((a * Math.PI) / 180) * s.s * 0.2} cy={s.y - s.s * 0.05 + Math.sin((a * Math.PI) / 180) * s.s * 0.18} r={s.s * 0.2} fill={a % 144 ? '#3F6B22' : '#4F7E2B'} />
        ))}
        <circle cx={s.x} cy={s.y - s.s * 0.06} r={s.s * 0.18} fill="#5D8F33" />
      </g>
    )),
  bokchoy: (c) =>
    spots(c, 22, 0.9, 0.3).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <ellipse cx={s.x + s.s * 0.15} cy={s.y} rx={s.s * 0.38} ry={s.s * 0.26} fill="#3E6B26" />
        <ellipse cx={s.x - s.s * 0.18} cy={s.y} rx={s.s * 0.3} ry={s.s * 0.11} fill="#DDEBC2" />
        <line x1={s.x - s.s * 0.1} y1={s.y} x2={s.x + s.s * 0.45} y2={s.y} stroke="#B9D49A" strokeWidth={0.8} />
      </g>
    )),
  spinach: (c) => [
    bed(c, '#2F5A22', '#1D3A14'),
    ...spots({ ...c, fill: 1 }, 10, 1, 0.5)
      .filter((s) => inBed(c, s))
      .map((s) => <path key={s.i} d={leaf(s.x, s.y, s.s * 0.55, s.r)} fill={s.i % 2 ? '#3F7029' : '#4C8132'} stroke="#264A19" strokeWidth={0.4} />),
  ],
  carrot: (c) =>
    spots(c, 10, 1, 0.35).map((s) => (
      <g key={s.i}>
        <path d={flower(s.x, s.y, s.s * 0.5, 5)} fill="#E8742A" />
        <circle cx={s.x} cy={s.y} r={s.s * 0.2} fill="#F29A4E" />
      </g>
    )),
  cucumber: (c) =>
    spots(c, 12, 1, 0.3).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#3F6E2A" />
        <circle cx={s.x} cy={s.y} r={s.s / 2 - 1.1} fill="#D6E8B0" />
        {[0, 120, 240].map((a) => (
          <ellipse key={a} cx={s.x + Math.cos((a * Math.PI) / 180) * s.s * 0.16} cy={s.y + Math.sin((a * Math.PI) / 180) * s.s * 0.16} rx={0.9} ry={0.5} fill="#A9C77E" />
        ))}
      </g>
    )),
  edamame: (c) =>
    spots(c, 16, 1, 0.35).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <rect x={s.x - s.s / 2} y={s.y - s.s * 0.16} width={s.s} height={s.s * 0.32} rx={s.s * 0.16} fill="#6C9C37" />
        {[-0.28, 0, 0.28].map((k) => (
          <circle key={k} cx={s.x + k * s.s} cy={s.y} r={s.s * 0.12} fill="#8BBF4F" />
        ))}
      </g>
    )),
  mixedveg: (c) =>
    spots(c, 5, 1.2, 0.5).map((s) =>
      s.i % 3 === 0 ? <circle key={s.i} cx={s.x} cy={s.y} r={s.s * 0.38} fill="#5E9A3A" /> : s.i % 3 === 1 ? <rect key={s.i} x={s.x - s.s * 0.35} y={s.y - s.s * 0.35} width={s.s * 0.7} height={s.s * 0.7} rx={0.6} fill="#E9842F" /> : <rect key={s.i} x={s.x - s.s * 0.3} y={s.y - s.s * 0.3} width={s.s * 0.6} height={s.s * 0.6} rx={1} fill="#F2CB45" />,
    ),
  tomato: (c) =>
    spots(c, 13, 0.95, 0.3).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#D23C26" />
        <circle cx={s.x - s.s * 0.15} cy={s.y - s.s * 0.15} r={s.s * 0.12} fill="#F28870" opacity={0.8} />
        <path d={flower(s.x, s.y - s.s * 0.05, s.s * 0.15, 5)} fill="#4B7A2A" />
      </g>
    )),
  avocado: (c) =>
    spots(c, 22, 0.8, 0.2).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s / 2} ${s.y} a ${s.s / 2} ${s.s / 3} 0 0 1 ${s.s} 0 a ${s.s / 2} ${s.s / 5} 0 0 0 -${s.s} 0z`} fill="#2F4A1D" />
        <path d={`M${s.x - s.s / 2 + 1.4} ${s.y} a ${s.s / 2 - 1.4} ${s.s / 3 - 1.4} 0 0 1 ${s.s - 2.8} 0 a ${s.s / 2} ${s.s / 5} 0 0 0 -${s.s - 2.8} 0z`} fill="#C6D77B" />
      </g>
    )),
  mushroom: (c) =>
    spots(c, 13, 1, 0.3).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#6E4A30" />
        <path d={`M${s.x - s.s * 0.25} ${s.y - s.s * 0.25} L${s.x + s.s * 0.25} ${s.y + s.s * 0.25} M${s.x + s.s * 0.25} ${s.y - s.s * 0.25} L${s.x - s.s * 0.25} ${s.y + s.s * 0.25}`} stroke="#D9C2A6" strokeWidth={0.9} />
      </g>
    )),
  pepper: (c) => spots(c, 16, 1, 0.35).map((s) => <rect key={s.i} x={s.x - s.s / 2} y={s.y - 1.6} width={s.s} height={3.2} rx={1.6} fill={s.i % 4 ? '#C9341F' : '#E8B23A'} transform={`rotate(${s.r} ${s.x} ${s.y})`} />),
  cabbage: (c) => spots(c, 12, 1.4, 0.5).map((s) => <path key={s.i} d={`M${s.x - s.s / 2} ${s.y} q ${s.s / 2} -3 ${s.s} 0`} stroke={s.i % 2 ? '#B9CE8C' : '#D9E6B6'} strokeWidth={1.6} fill="none" strokeLinecap="round" transform={`rotate(${s.r} ${s.x} ${s.y})`} />),
  onion: (c) => spots(c, 12, 0.9, 0.35).map((s) => <g key={s.i}><circle cx={s.x} cy={s.y} r={s.s / 2} fill="none" stroke="#E9D3B8" strokeWidth={1.4} /><circle cx={s.x} cy={s.y} r={s.s / 3.2} fill="none" stroke="#D9BFA0" strokeWidth={1} /></g>),
  garlic: (c) => spots(c, 9, 0.8, 0.35).map((s) => <path key={s.i} d={`M${s.x} ${s.y - s.s / 2} q ${s.s / 2} ${s.s / 2} 0 ${s.s} q -${s.s / 2.4} -${s.s / 2} 0 -${s.s}`} fill="#F4ECDD" stroke="#D9C9AE" strokeWidth={0.5} transform={`rotate(${s.r} ${s.x} ${s.y})`} />),
  ginger: (c) => spots(c, 9, 0.8, 0.35).map((s) => <circle key={s.i} cx={s.x} cy={s.y} r={s.s / 2} fill="#EBD18C" stroke="#B4914A" strokeWidth={0.8} />),
  lettuce: (c) => spots(c, 18, 0.9, 0.35).map((s) => <path key={s.i} d={flower(s.x, s.y, s.s * 0.5, 9)} fill={s.i % 2 ? '#8FBF5A' : '#A9D06F'} stroke="#6C9A3C" strokeWidth={0.5} />),

  kiwi: (c) =>
    spots(c, 18, 0.9, 0.25).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#7B5B36" />
        <circle cx={s.x} cy={s.y} r={s.s / 2 - 1.2} fill="#8DB33A" />
        <circle cx={s.x} cy={s.y} r={s.s / 2 - 3} fill="#A6C94E" />
        <ellipse cx={s.x} cy={s.y} rx={s.s * 0.13} ry={s.s * 0.09} fill="#F2F2D5" />
        {Array.from({ length: 10 }).map((_, k) => (
          <circle key={k} cx={s.x + Math.cos((k * 36 * Math.PI) / 180) * s.s * 0.22} cy={s.y + Math.sin((k * 36 * Math.PI) / 180) * s.s * 0.22} r={0.55} fill="#1F1A10" />
        ))}
      </g>
    )),
  orange: (c) =>
    spots(c, 20, 0.85, 0.25).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s / 2} ${s.y} a ${s.s / 2} ${s.s / 2} 0 0 1 ${s.s} 0 z`} fill="#E9861F" />
        <path d={`M${s.x - s.s / 2 + 1.4} ${s.y} a ${s.s / 2 - 1.4} ${s.s / 2 - 1.4} 0 0 1 ${s.s - 2.8} 0 z`} fill="#F7A93D" />
        {[30, 60, 90, 120, 150].map((a) => (
          <line key={a} x1={s.x} y1={s.y} x2={s.x + Math.cos((a * Math.PI) / 180) * (s.s / 2 - 1.6)} y2={s.y - Math.sin((a * Math.PI) / 180) * (s.s / 2 - 1.6)} stroke="#FCD7A0" strokeWidth={0.6} />
        ))}
      </g>
    )),
  grapes: (c) =>
    spots(c, 9, 1.05, 0.25).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill={s.i % 4 ? '#6E3462' : '#82427A'} />
        <circle cx={s.x - s.s * 0.15} cy={s.y - s.s * 0.15} r={s.s * 0.12} fill="#C79AC0" opacity={0.7} />
      </g>
    )),
  mango: (c) =>
    spots(c, 11, 1, 0.2).map((s) => (
      <g key={s.i} transform={`rotate(${(s.r % 20) - 10} ${s.x} ${s.y})`}>
        <rect x={s.x - s.s / 2} y={s.y - s.s / 2} width={s.s} height={s.s} rx={2} fill="#F3AE33" />
        <rect x={s.x - s.s / 2 + 1} y={s.y - s.s / 2 + 1} width={s.s * 0.5} height={s.s * 0.35} rx={1} fill="#F8C966" opacity={0.7} />
      </g>
    )),
  papaya: (c) =>
    spots(c, 22, 0.85, 0.25).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s / 2} ${s.y} a ${s.s / 2} ${s.s / 3} 0 0 0 ${s.s} 0 a ${s.s / 2} ${s.s / 6} 0 0 1 -${s.s} 0z`} fill="#E77634" />
        {[-0.25, -0.08, 0.08, 0.25].map((k) => (
          <circle key={k} cx={s.x + k * s.s} cy={s.y + 1.4} r={0.9} fill="#2A1A12" />
        ))}
      </g>
    )),
  berries: (c) =>
    spots(c, 7, 1.05, 0.3).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill={s.i % 3 ? '#3D4378' : '#2F3463'} />
        <circle cx={s.x} cy={s.y - s.s * 0.1} r={s.s * 0.13} fill="#1F2240" />
        <circle cx={s.x - s.s * 0.18} cy={s.y + s.s * 0.12} r={s.s * 0.1} fill="#8D96C8" opacity={0.6} />
      </g>
    )),
  strawberry: (c) =>
    spots(c, 13, 0.95, 0.3).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x} ${s.y + s.s / 2} C ${s.x - s.s * 0.7} ${s.y} ${s.x - s.s * 0.4} ${s.y - s.s / 2} ${s.x} ${s.y - s.s * 0.35} C ${s.x + s.s * 0.4} ${s.y - s.s / 2} ${s.x + s.s * 0.7} ${s.y} ${s.x} ${s.y + s.s / 2}z`} fill="#D2322B" />
        <path d={flower(s.x, s.y - s.s * 0.38, s.s * 0.18, 5)} fill="#4B7A2A" />
        {[-0.15, 0.15, 0, -0.1, 0.1].map((k, j) => (
          <circle key={j} cx={s.x + k * s.s} cy={s.y + (j - 2) * s.s * 0.08} r={0.5} fill="#F5D48A" />
        ))}
      </g>
    )),
  banana: (c) =>
    spots(c, 12, 0.95, 0.3).map((s) => (
      <g key={s.i}>
        <circle cx={s.x} cy={s.y} r={s.s / 2} fill="#F6E3A3" stroke="#E8CB6B" strokeWidth={0.8} />
        <circle cx={s.x} cy={s.y} r={s.s * 0.12} fill="#D7C07D" />
      </g>
    )),
  apple: (c) =>
    spots(c, 20, 0.85, 0.25).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s / 2} ${s.y} a ${s.s / 2} ${s.s / 3.2} 0 0 1 ${s.s} 0 z`} fill="#BE3228" />
        <path d={`M${s.x - s.s / 2 + 1.4} ${s.y} a ${s.s / 2 - 1.4} ${s.s / 3.2 - 1.4} 0 0 1 ${s.s - 2.8} 0 z`} fill="#F6EBC9" />
      </g>
    )),
  lemon: (c) =>
    spots(c, 16, 0.85, 0.3).map((s) => (
      <g key={s.i} transform={`rotate(${s.r} ${s.x} ${s.y})`}>
        <path d={`M${s.x - s.s / 2} ${s.y} a ${s.s / 2} ${s.s / 2} 0 0 1 ${s.s} 0 z`} fill="#EBC72A" />
        <path d={`M${s.x - s.s / 2 + 1.3} ${s.y} a ${s.s / 2 - 1.3} ${s.s / 2 - 1.3} 0 0 1 ${s.s - 2.6} 0 z`} fill="#F8E77A" />
      </g>
    )),
  yoghurt: (c) => [
    bed(c, '#FBF8F1', '#DCD3C2'),
    <path key="swirl" d={`M${c.w * 0.3} ${c.h * 0.5} q ${c.w * 0.2} -${c.h * 0.25} ${c.w * 0.4} 0 q -${c.w * 0.2} ${c.h * 0.2} -${c.w * 0.3} -${c.h * 0.05}`} stroke="#E8DFCF" strokeWidth={2.2} fill="none" strokeLinecap="round" />,
  ],
  milk: (c) => [bed(c, '#FBFAF5', '#E1DACB')],
  nuts: (c) =>
    spots(c, 10, 1, 0.35).map((s) =>
      s.i % 2 ? (
        <path key={s.i} d={`M${s.x} ${s.y - s.s / 2} q ${s.s / 2.2} ${s.s / 2} 0 ${s.s} q -${s.s / 2.2} -${s.s / 2} 0 -${s.s}`} fill="#A86A38" stroke="#7C4A22" strokeWidth={0.5} transform={`rotate(${s.r} ${s.x} ${s.y})`} />
      ) : (
        <path key={s.i} d={blob(s.x, s.y, s.s * 0.45, c.rand)} fill="#B88752" stroke="#7E5429" strokeWidth={0.6} />
      ),
    ),
  chia: (c) => spots(c, 2.4, 1, 0.5).map((s) => <circle key={s.i} cx={s.x} cy={s.y} r={0.55} fill={s.i % 3 ? '#3B3632' : '#8E857A'} />),
  butter: (c) => spots(c, 14, 0.5, 0.2).map((s) => <rect key={s.i} x={s.x - s.s / 2} y={s.y - s.s / 3} width={s.s} height={s.s * 0.66} rx={1.6} fill="#F6DF8C" stroke="#E2C25A" strokeWidth={0.6} />),
  peanutbutter: (c) => spots(c, 16, 0.6, 0.2).map((s) => <path key={s.i} d={blob(s.x, s.y, s.s * 0.5, c.rand)} fill="#B57B3E" stroke="#8D5A25" strokeWidth={0.6} />),
  miso: (c) => spots(c, 14, 0.6, 0.2).map((s) => <path key={s.i} d={blob(s.x, s.y, s.s * 0.5, c.rand)} fill="#BE8E52" />),
}

function noodleRenderer(c: ArtCtx, base: string, strand: string, dark: string): ReactNode {
  const f = bedScale(c.fill)
  const lines = Math.round((c.h / 3.2) * f)
  const ix = (c.w * (1 - f)) / 2
  const iy = (c.h * (1 - f)) / 2
  return [
    bed(c, base, dark),
    ...Array.from({ length: lines }).map((_, i) => {
      const y = iy + 3 + (i * (c.h - iy * 2 - 6)) / Math.max(1, lines - 1)
      const amp = 2 + c.rand() * 2.5
      const seg = 9 + c.rand() * 5
      let d = `M${ix + 2} ${y}`
      for (let x = ix + 2; x < c.w - ix - 2; x += seg) d += ` q ${seg / 2} ${i % 2 ? amp : -amp} ${seg} 0`
      return <path key={i} d={d} stroke={i % 3 ? strand : dark} strokeWidth={1.3} fill="none" strokeLinecap="round" opacity={0.9} />
    }),
  ]
}

function breadSlice(s: Spot, crumb: string, crust: string, inner: string, seeded = false): ReactNode {
  const w = s.s
  const x = s.x - w / 2
  const y = s.y - w / 2
  return (
    <g key={s.i} transform={`rotate(${(s.r % 24) - 12} ${s.x} ${s.y})`}>
      <path d={`M${x} ${y + w * 0.3} q 0 -${w * 0.32} ${w / 2} -${w * 0.32} q ${w / 2} 0 ${w / 2} ${w * 0.32} v ${w * 0.62} q 0 ${w * 0.06} -${w * 0.06} ${w * 0.06} h -${w * 0.88} q -${w * 0.06} 0 -${w * 0.06} -${w * 0.06} z`} fill={crust} />
      <path d={`M${x + 2} ${y + w * 0.31} q 0 -${w * 0.27} ${w / 2 - 2} -${w * 0.27} q ${w / 2 - 2} 0 ${w / 2 - 2} ${w * 0.27} v ${w * 0.58} h -${w - 4} z`} fill={crumb} />
      <circle cx={s.x - w * 0.15} cy={s.y + w * 0.05} r={w * 0.05} fill={inner} />
      <circle cx={s.x + w * 0.18} cy={s.y + w * 0.2} r={w * 0.04} fill={inner} />
      <circle cx={s.x + w * 0.05} cy={s.y - w * 0.12} r={w * 0.035} fill={inner} />
      {seeded && [0, 1, 2, 3, 4].map((k) => <ellipse key={k} cx={x + w * (0.2 + k * 0.15)} cy={y + w * (0.45 + (k % 2) * 0.25)} rx={1} ry={0.5} fill="#6E4520" />)}
    </g>
  )
}

function blob(x: number, y: number, r: number, rand: () => number) {
  const pts = 7
  const p = Array.from({ length: pts }).map((_, i) => {
    const a = (i / pts) * Math.PI * 2
    const rr = r * (0.75 + rand() * 0.4)
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]
  })
  let d = `M${(p[0][0] + p[pts - 1][0]) / 2} ${(p[0][1] + p[pts - 1][1]) / 2}`
  for (let i = 0; i < pts; i++) {
    const [cx, cy] = p[i]
    const [nx, ny] = p[(i + 1) % pts]
    d += ` Q${cx} ${cy} ${(cx + nx) / 2} ${(cy + ny) / 2}`
  }
  return d + 'Z'
}

function leaf(x: number, y: number, r: number, rot: number) {
  const a = (rot * Math.PI) / 180
  const dx = Math.cos(a) * r
  const dy = Math.sin(a) * r
  return `M${x - dx} ${y - dy} Q${x - dy * 0.8} ${y + dx * 0.8} ${x + dx} ${y + dy} Q${x + dy * 0.8} ${y - dx * 0.8} ${x - dx} ${y - dy}Z`
}

function flower(x: number, y: number, r: number, petals: number) {
  let d = ''
  for (let i = 0; i <= petals * 2; i++) {
    const a = (i / (petals * 2)) * Math.PI * 2
    const rr = i % 2 ? r * 0.72 : r
    d += `${i ? 'L' : 'M'}${x + Math.cos(a) * rr} ${y + Math.sin(a) * rr}`
  }
  return d + 'Z'
}

// ── Overlays (sauces & toppings) ─────────────────────────────
const OVERLAY: Partial<Record<ArtKind, { color: string; kind: 'drizzle' | 'seeds' | 'rings' | 'crisps'; width?: number; opacity?: number; accent?: string }>> = {
  'sauce-sesame': { color: '#D2B07E', kind: 'drizzle', width: 2.2, opacity: 0.92, accent: '#F4E4C4' },
  'sauce-teriyaki': { color: '#3B1D0E', kind: 'drizzle', width: 2.4, opacity: 0.85, accent: '#9A5A2A' },
  'sauce-garlic': { color: '#F6EED6', kind: 'drizzle', width: 2.2, opacity: 0.95, accent: '#FFFFFF' },
  'sauce-lemon': { color: '#E4CB52', kind: 'drizzle', width: 1.8, opacity: 0.75, accent: '#FFF3A8' },
  'sauce-soy': { color: '#2E1A10', kind: 'drizzle', width: 1.6, opacity: 0.7 },
  honey: { color: '#E0A526', kind: 'drizzle', width: 1.8, opacity: 0.85, accent: '#FFD877' },
  syrup: { color: '#9C4F18', kind: 'drizzle', width: 2, opacity: 0.85, accent: '#D88A44' },
  oil: { color: '#C9B444', kind: 'drizzle', width: 1.2, opacity: 0.5 },
  sesame: { color: '#F3E7C8', kind: 'seeds', accent: '#3A2E22' },
  chia: { color: '#3B3632', kind: 'seeds' },
  springonion: { color: '#5E9A3A', kind: 'rings', accent: '#CFE6A8' },
  shallots: { color: '#B4692C', kind: 'crisps', accent: '#7A3F14' },
  granola: { color: '#C48A45', kind: 'crisps', accent: '#7E4F1E' },
}

export const isOverlayArt = (k: ArtKind) => k in OVERLAY

export function overlay(art: ArtKind, c: ArtCtx, amount = 1): ReactNode {
  const o = OVERLAY[art]
  if (!o) return null
  const a = Math.max(0.4, Math.min(1.6, amount))
  if (o.kind === 'drizzle') {
    const n = Math.max(2, Math.round((c.h / 18) * a))
    return (
      <g opacity={o.opacity}>
        {Array.from({ length: n }).map((_, i) => {
          const y0 = (c.h / (n + 1)) * (i + 1) + (c.rand() - 0.5) * 6
          const zig = 8 + c.rand() * 6
          let d = `M${c.w * 0.1} ${y0}`
          for (let x = c.w * 0.1; x < c.w * 0.9; x += zig) d += ` q ${zig / 2} ${i % 2 ? -5 : 5} ${zig} ${(c.rand() - 0.5) * 3}`
          return (
            <g key={i}>
              <path d={d} stroke={o.color} strokeWidth={o.width! * a} fill="none" strokeLinecap="round" />
              {o.accent && <path d={d} stroke={o.accent} strokeWidth={0.5} fill="none" strokeLinecap="round" opacity={0.6} transform="translate(-0.5 -0.6)" />}
            </g>
          )
        })}
      </g>
    )
  }
  const pts = spots({ ...c, fill: Math.min(1.15, 0.45 * a) }, o.kind === 'seeds' ? 5 : 8, 1, 0.5)
  return (
    <g>
      {pts.map((s) => {
        if (o.kind === 'seeds')
          return <ellipse key={s.i} cx={s.x} cy={s.y} rx={1.1} ry={0.6} fill={s.i % 6 ? o.color : o.accent ?? o.color} transform={`rotate(${s.r} ${s.x} ${s.y})`} />
        if (o.kind === 'rings')
          return <circle key={s.i} cx={s.x} cy={s.y} r={1.7} fill={o.accent} stroke={o.color} strokeWidth={1} />
        return <path key={s.i} d={blob(s.x, s.y, 1.8, c.rand)} fill={s.i % 2 ? o.color : o.accent} />
      })}
    </g>
  )
}

export function renderFood(art: ArtKind, c: ArtCtx, fallbackColor = '#C9B79A'): ReactNode {
  const r = R[art]
  if (r) return r(c)
  if (OVERLAY[art]) return overlay(art, c, 1)
  return spots(c, 12, 1).map((s) => <circle key={s.i} cx={s.x} cy={s.y} r={s.s / 2.2} fill={fallbackColor} />)
}

/** Gradient defs used by beds — include once per <svg>. */
export function ArtDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`heap-${id}`} cx="45%" cy="40%" r="70%">
        <stop offset="0%" stopColor="#fff" stopOpacity={0.45} />
        <stop offset="70%" stopColor="#fff" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.18} />
      </radialGradient>
    </defs>
  )
}
