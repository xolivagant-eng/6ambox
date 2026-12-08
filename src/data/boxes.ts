import type { FoodGroup } from '@/types'

export interface Compartment {
  id: string
  label: string
  /** Position in % of the box interior. */
  x: number
  y: number
  w: number
  h: number
  accepts: FoodGroup[]
  /** Roughly how many grams fill this compartment. */
  capacity: number
  round?: boolean
  /** Corner radius override for this well, in tray units (tray width = 1000). */
  r?: number
}

export type TrayMaterial = 'lacquer' | 'wood' | 'glass' | 'plastic'

export interface BoxStyle {
  material: TrayMaterial
  shell: string
  rim: string
  well: string
  wellEdge: string
  /** Outer corner radius, tray units (width = 1000). */
  radius: number
  /** Default well corner radius, tray units. */
  wellRadius: number
  /** Rim width as % of the tray's width (left/right) and height (top/bottom). */
  padding: number
  glass?: boolean
}

export interface BoxType {
  id: string
  name: string
  jp: string
  tagline: string
  aspect: number // width / height
  style: BoxStyle
  layouts: { id: string; name: string; compartments: Compartment[] }[]
  /** Where the geometry came from, for future editing. */
  geometrySource?: string
}

const C = (id: string, label: string, x: number, y: number, w: number, h: number, accepts: FoodGroup[], capacity: number, round = false): Compartment => ({
  id, label, x, y, w, h, accepts, capacity, round,
})

export const BOXES: BoxType[] = [
  {
    id: 'classic',
    name: 'Classic Japanese Bento',
    jp: '和弁当',
    tagline: 'Lacquered two-tone box. A generous rice bed, a hero main and two small okazu wells.',
    aspect: 1.5,
    style: { material: 'lacquer', shell: '#231A16', rim: '#3A2A22', well: '#7E1E14', wellEdge: '#5E150D', radius: 40, wellRadius: 16, padding: 3.2 },
    layouts: [
      {
        id: 'classic-4',
        name: 'Four wells',
        compartments: [
          C('rice', 'Rice', 0, 0, 48.5, 100, ['carb'], 220),
          C('main', 'Main', 51.5, 0, 48.5, 54, ['protein'], 160),
          C('okazu', 'Okazu', 51.5, 57, 23, 43, ['vegetable'], 150),
          C('fruit', 'Fruit', 77.5, 57, 22.5, 43, ['fruit', 'side'], 150),
        ],
      },
      {
        id: 'classic-makunouchi',
        name: 'Makunouchi (6 wells)',
        compartments: [
          C('rice', 'Rice', 0, 0, 40, 100, ['carb'], 200),
          C('main', 'Main', 43, 0, 32, 48, ['protein'], 130),
          C('side', 'Second main', 78, 0, 22, 48, ['protein', 'side'], 100),
          C('veg1', 'Greens', 43, 52, 18, 48, ['vegetable'], 100),
          C('veg2', 'Colour', 64, 52, 17, 48, ['vegetable'], 100),
          C('fruit', 'Fruit', 84, 52, 16, 48, ['fruit', 'side'], 100),
        ],
      },
    ],
  },
  {
    id: 'breakfast',
    name: 'Breakfast Box',
    jp: '朝ごはん箱',
    tagline: 'A light birch box for the 6 a.m. rush — toast, eggs, fruit and a cup of yoghurt.',
    aspect: 1.35,
    style: { material: 'wood', shell: '#C9A878', rim: '#B8956A', well: '#F3E6CF', wellEdge: '#DCC7A3', radius: 34, wellRadius: 20, padding: 3.6 },
    layouts: [
      {
        id: 'breakfast-5',
        name: 'Five wells',
        compartments: [
          C('carb', 'Toast & grains', 0, 0, 52, 58, ['carb'], 140),
          C('protein', 'Eggs & protein', 55, 0, 45, 40, ['protein'], 110),
          C('fruit', 'Fruit', 55, 43, 45, 57, ['fruit'], 150),
          C('cup', 'Yoghurt cup', 0, 61, 26, 39, ['side', 'dairy'], 160, true),
          C('greens', 'Greens', 29, 61, 23, 39, ['vegetable'], 70),
        ],
      },
    ],
  },
  {
    id: 'glass',
    name: 'Glass Lunchbox',
    jp: 'ガラス容器',
    tagline: 'Borosilicate, oven-safe, see-through. A tall side well and a T-divided main — or one long divider.',
    aspect: 1.325,
    geometrySource: 'Measured from a top-down product photo of a T-divider glass container (outer 876×661 px, divider at 38.7% of the interior) and the two-well glass boxes in the reference meal photos.',
    style: { material: 'glass', shell: 'rgba(214,226,224,0.55)', rim: '#9FB2AE', well: 'rgba(250,252,251,0.6)', wellEdge: 'rgba(120,150,146,0.5)', radius: 92, wellRadius: 62, padding: 4, glass: true },
    layouts: [
      {
        id: 'glass-3',
        name: 'T-divider (3 wells)',
        compartments: [
          C('protein', 'Main', 44.4, 0, 55.6, 47.1, ['carb', 'protein'], 220),
          C('veg', 'Veg', 44.4, 53.7, 55.6, 46.3, ['vegetable', 'side'], 180),
          C('base', 'Side', 0, 0, 38.7, 100, ['fruit', 'side', 'vegetable'], 200),
        ],
      },
      {
        id: 'glass-2',
        name: 'Two wells',
        compartments: [
          C('main', 'Main', 44.4, 0, 55.6, 100, ['carb', 'protein', 'vegetable'], 380),
          C('side', 'Side', 0, 0, 38.7, 100, ['fruit', 'side', 'vegetable', 'carb'], 200),
        ],
      },
    ],
  },
  {
    id: 'everyday',
    name: 'Everyday Meal-prep Tray',
    jp: '作り置き弁当',
    tagline: 'The matte grey three-well tray: rice and main on the right, fruit and veg stacked on the left.',
    aspect: 1.451,
    geometrySource: 'Measured from a top-down product photo of a grey three-compartment tray (outer 971×669 px; left column 39.4% of the interior, split at 47.8% / 50.3%).',
    style: { material: 'plastic', shell: '#54585B', rim: '#6A6E71', well: '#5E6265', wellEdge: '#45494B', radius: 74, wellRadius: 42, padding: 2 },
    layouts: [
      {
        id: 'everyday-3',
        name: 'Three wells',
        compartments: [
          C('fruit', 'Fruit', 0, 0, 39.4, 47.8, ['fruit', 'side'], 130),
          C('veg', 'Veg', 0, 50.3, 39.4, 49.7, ['vegetable', 'side'], 130),
          C('main', 'Rice & main', 41.5, 0, 58.5, 100, ['carb', 'protein'], 400),
        ],
      },
    ],
  },
  {
    id: 'custom',
    name: 'Custom Bento',
    jp: '自由弁当',
    tagline: 'Pick a grid, rename the wells, move food wherever you like.',
    aspect: 1.45,
    style: { material: 'plastic', shell: '#56602C', rim: '#46501F', well: '#F2EAD9', wellEdge: '#D9CBB0', radius: 38, wellRadius: 20, padding: 3.4 },
    layouts: [
      {
        id: 'custom-2x2',
        name: 'Grid 2 × 2',
        compartments: [
          C('a', 'Well A', 0, 0, 49, 49, ['carb'], 170),
          C('b', 'Well B', 51, 0, 49, 49, ['protein'], 150),
          C('c', 'Well C', 0, 51, 49, 49, ['vegetable'], 120),
          C('d', 'Well D', 51, 51, 49, 49, ['fruit', 'side'], 120),
        ],
      },
      {
        id: 'custom-3col',
        name: 'Three columns',
        compartments: [
          C('a', 'Left', 0, 0, 32, 100, ['carb'], 200),
          C('b', 'Middle', 34, 0, 32, 100, ['protein'], 170),
          C('c', 'Right', 68, 0, 32, 100, ['vegetable', 'fruit', 'side'], 170),
        ],
      },
      {
        id: 'custom-6',
        name: 'Six-pack',
        compartments: [
          C('a', 'Well 1', 0, 0, 32, 49, ['carb'], 110),
          C('b', 'Well 2', 34, 0, 32, 49, ['carb', 'protein'], 110),
          C('c', 'Well 3', 68, 0, 32, 49, ['protein'], 110),
          C('d', 'Well 4', 0, 51, 32, 49, ['vegetable'], 100),
          C('e', 'Well 5', 34, 51, 32, 49, ['vegetable', 'side'], 100),
          C('f', 'Well 6', 68, 51, 32, 49, ['fruit'], 110),
        ],
      },
      {
        id: 'custom-hero',
        name: 'Hero + 3',
        compartments: [
          C('a', 'Hero', 0, 0, 64, 62, ['carb', 'protein'], 300),
          C('b', 'Side', 66, 0, 34, 62, ['vegetable'], 110),
          C('c', 'Small 1', 0, 64, 49, 36, ['fruit', 'side'], 80),
          C('d', 'Small 2', 51, 64, 49, 36, ['side', 'vegetable'], 80),
        ],
      },
    ],
  },
]

export const getBox = (id: string) => BOXES.find((b) => b.id === id) ?? BOXES[0]
export const getLayout = (boxId: string, layoutId?: string) => {
  const box = getBox(boxId)
  return box.layouts.find((l) => l.id === layoutId) ?? box.layouts[0]
}

export const BENTO_STEPS: { id: string; n: string; title: string; short: string; prompt: string; jp: string; groups: FoodGroup[]; foods: string[] }[] = [
  { id: 'carb', n: '01', title: 'Carbohydrates', short: 'Carbs', prompt: 'Start with a base', jp: '主食', groups: ['carb'], foods: ['rice-white', 'rice-brown', 'soba', 'udon', 'potato', 'sweet-potato', 'sourdough', 'bread-ww', 'oatmeal'] },
  { id: 'protein', n: '02', title: 'Protein', short: 'Protein', prompt: 'Choose your protein', jp: '主菜', groups: ['protein'], foods: ['chicken-teriyaki', 'chicken-katsu', 'chicken-grilled', 'salmon', 'shrimp-garlic', 'beef-yakiniku', 'gyoza', 'tofu', 'egg', 'tamagoyaki'] },
  { id: 'veg', n: '03', title: 'Vegetables', short: 'Vegetables', prompt: 'Add some greens', jp: '副菜', groups: ['vegetable'], foods: ['broccoli', 'bok-choy', 'spinach', 'carrot', 'cucumber-salad', 'tomato', 'edamame', 'mixed-veg'] },
  { id: 'fruit', n: '04', title: 'Fruits', short: 'Fruit', prompt: 'Something fresh', jp: '果物', groups: ['fruit'], foods: ['kiwi', 'orange', 'grapes', 'mango', 'papaya', 'strawberry', 'berries'] },
  { id: 'extras', n: '05', title: 'Extras', short: 'Extras', prompt: 'One last extra', jp: '添え物', groups: ['side', 'sauce', 'topping'], foods: ['greek-yoghurt', 'nuts', 'kimchi', 'tsukemono', 'spring-onion', 'sesame-seeds', 'sauce-sesame', 'sauce-teriyaki', 'sauce-garlic', 'sauce-lemon', 'fried-shallots'] },
]

/** Sauces & toppings sit on top of another food rather than taking up a well. */
export const isOverlay = (group: FoodGroup) => group === 'sauce' || group === 'topping'

// ── Geometry ─────────────────────────────────────────────────
// Tray geometry is pure data: every renderer works in "tray units" where the
// tray is 1000 wide and 1000 / aspect tall.

export interface WellGeometry {
  comp: Compartment
  x: number
  y: number
  w: number
  h: number
  r: number
  /** SVG path of the well opening. */
  d: string
}

export interface TrayGeometry {
  W: number
  H: number
  outer: string
  wells: WellGeometry[]
}

export function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  return `M${x + rr} ${y}H${x + w - rr}A${rr} ${rr} 0 0 1 ${x + w} ${y + rr}V${y + h - rr}A${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}H${x + rr}A${rr} ${rr} 0 0 1 ${x} ${y + h - rr}V${y + rr}A${rr} ${rr} 0 0 1 ${x + rr} ${y}Z`
}

const ellipsePath = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y + h / 2}A${w / 2} ${h / 2} 0 1 0 ${x + w} ${y + h / 2}A${w / 2} ${h / 2} 0 1 0 ${x} ${y + h / 2}Z`

export function trayGeometry(box: BoxType, compartments: Compartment[]): TrayGeometry {
  const W = 1000
  const H = W / box.aspect
  const px = (box.style.padding / 100) * W
  const py = (box.style.padding / 100) * H
  const iw = W - 2 * px
  const ih = H - 2 * py
  const wells = compartments.map((comp) => {
    const x = px + (comp.x / 100) * iw
    const y = py + (comp.y / 100) * ih
    const w = (comp.w / 100) * iw
    const h = (comp.h / 100) * ih
    const r = comp.round ? Math.min(w, h) / 2 : Math.min(comp.r ?? box.style.wellRadius, w / 2, h / 2)
    return { comp, x, y, w, h, r, d: comp.round ? ellipsePath(x, y, w, h) : roundedRect(x, y, w, h, r) }
  })
  return { W, H, outer: roundedRect(0, 0, W, H, box.style.radius), wells }
}
