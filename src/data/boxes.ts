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
}

export interface BoxStyle {
  shell: string
  rim: string
  well: string
  wellEdge: string
  radius: number
  wellRadius: number
  padding: number
  glass?: boolean
  lid?: string
}

export interface BoxType {
  id: string
  name: string
  jp: string
  tagline: string
  aspect: number // width / height
  style: BoxStyle
  layouts: { id: string; name: string; compartments: Compartment[] }[]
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
    style: { shell: '#231A16', rim: '#3A2A22', well: '#7E1E14', wellEdge: '#5E150D', radius: 22, wellRadius: 10, padding: 3.2 },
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
    style: { shell: '#C9A878', rim: '#B8956A', well: '#F3E6CF', wellEdge: '#DCC7A3', radius: 18, wellRadius: 12, padding: 3.6 },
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
    tagline: 'Borosilicate, oven-safe, see-through. Three roomy wells for meal-prep lunches.',
    aspect: 1.55,
    style: { shell: 'rgba(214,226,224,0.55)', rim: '#9FB2AE', well: 'rgba(245,250,248,0.75)', wellEdge: 'rgba(120,150,146,0.45)', radius: 30, wellRadius: 20, padding: 4.2, glass: true, lid: '#3E5C58' },
    layouts: [
      {
        id: 'glass-3',
        name: 'Three wells',
        compartments: [
          C('base', 'Base', 0, 0, 56, 100, ['carb'], 240),
          C('protein', 'Protein', 59, 0, 41, 49, ['protein'], 160),
          C('veg', 'Veg & fruit', 59, 52, 41, 48, ['vegetable', 'fruit', 'side'], 140),
        ],
      },
      {
        id: 'glass-2',
        name: 'Two wells',
        compartments: [
          C('main', 'Main', 0, 0, 62, 100, ['carb', 'protein'], 360),
          C('side', 'Side', 65, 0, 35, 100, ['vegetable', 'fruit', 'side'], 180),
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
    style: { shell: '#56602C', rim: '#46501F', well: '#F2EAD9', wellEdge: '#D9CBB0', radius: 20, wellRadius: 12, padding: 3.4 },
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

export const BENTO_STEPS: { id: string; n: string; title: string; jp: string; groups: FoodGroup[]; foods: string[] }[] = [
  { id: 'box', n: '01', title: 'Choose your box', jp: '箱', groups: [], foods: [] },
  { id: 'carb', n: '02', title: 'Carbohydrates', jp: '主食', groups: ['carb'], foods: ['rice-white', 'rice-brown', 'soba', 'sourdough', 'bread-ww', 'sweet-potato', 'oatmeal'] },
  { id: 'protein', n: '03', title: 'Protein', jp: '主菜', groups: ['protein'], foods: ['chicken-teriyaki', 'chicken-grilled', 'salmon', 'shrimp-garlic', 'beef-yakiniku', 'tofu', 'egg'] },
  { id: 'veg', n: '04', title: 'Vegetables', jp: '副菜', groups: ['vegetable'], foods: ['broccoli', 'bok-choy', 'spinach', 'carrot', 'cucumber-salad', 'edamame', 'mixed-veg'] },
  { id: 'fruit', n: '05', title: 'Fruits & sides', jp: '果物', groups: ['fruit', 'side'], foods: ['kiwi', 'orange', 'grapes', 'mango', 'papaya', 'berries', 'greek-yoghurt', 'nuts'] },
  { id: 'top', n: '06', title: 'Sauces & toppings', jp: 'たれ', groups: ['sauce', 'topping'], foods: ['sauce-sesame', 'sauce-teriyaki', 'sauce-garlic', 'sauce-lemon', 'sesame-seeds', 'spring-onion', 'fried-shallots'] },
]

/** Sauces & toppings sit on top of another food rather than taking up a well. */
export const isOverlay = (group: FoodGroup) => group === 'sauce' || group === 'topping'
