import type { Food, Nutrients } from '@/types'

/**
 * 6AMBOX nutrition library — values per 100 g edible portion.
 *
 * 'usda' entries use reference values from USDA FoodData Central (SR Legacy /
 * Foundation descriptions quoted in `source.description`). Values are rounded and
 * are reference estimates: brands, cooking method and portioning change real values.
 *
 * 'composite' entries (sauces, glazed proteins) are built by 6AMBOX from the listed
 * USDA components in typical home-recipe proportions and are labelled as such in the UI.
 *
 * Added sugar and trans fat are not reported in SR Legacy for most foods; they are
 * only set where the food is naturally free of them (0) or where added sugar is a
 * known ingredient of a composite. Otherwise they stay undefined and show as "n/a".
 */
const n = (
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  satFat: number,
  fiber: number,
  sodium: number,
  extra: Partial<Nutrients> = {},
): Nutrients => ({ kcal, protein, carbs, fat, satFat, fiber, sodium, ...extra })

const PLANT = { transFat: 0, cholesterol: 0, addedSugar: 0 }
const usda = (description: string) => ({ kind: 'usda' as const, description: `USDA FDC — ${description}` })
const comp = (description: string) => ({ kind: 'composite' as const, description: `6AMBOX composite estimate — ${description}` })

export const FOODS: Food[] = [
  // ── Carbohydrates ────────────────────────────────────────
  { id: 'rice-white', name: 'Steamed rice', group: 'carb', art: 'rice', portion: 150, step: 25, inventoryCategory: 'Grains & Carbs', color: '#F7F3EA',
    per100g: n(130, 2.7, 28.2, 0.3, 0.08, 0.4, 1, PLANT), source: usda('Rice, white, short/long-grain, enriched, cooked') },
  { id: 'rice-brown', name: 'Brown rice', group: 'carb', art: 'brownrice', portion: 150, step: 25, inventoryCategory: 'Grains & Carbs', color: '#C9A877', tags: ['whole-grain'],
    per100g: n(112, 2.3, 23.5, 0.8, 0.17, 1.8, 5, PLANT), source: usda('Rice, brown, long-grain, cooked') },
  { id: 'soba', name: 'Japanese noodles (soba)', group: 'carb', art: 'noodles', portion: 160, step: 20, inventoryCategory: 'Grains & Carbs', color: '#B89A72',
    per100g: n(99, 5.1, 21.4, 0.1, 0.02, 0, 60, PLANT), source: usda('Noodles, japanese, soba, cooked') },
  { id: 'sourdough', name: 'Sourdough', group: 'carb', art: 'bread', portion: 64, step: 32, gramsPerPiece: 32, pieceName: 'slice', inventoryCategory: 'Grains & Carbs', color: '#E2C08F',
    per100g: n(272, 10.8, 51.9, 2.4, 0.5, 2.2, 602, { transFat: 0, cholesterol: 0 }), source: usda('Bread, french or vienna (includes sourdough)') },
  { id: 'bread-ww', name: 'Whole wheat bread', group: 'carb', art: 'wholewheat', portion: 64, step: 32, gramsPerPiece: 32, pieceName: 'slice', inventoryCategory: 'Grains & Carbs', color: '#A9784A', tags: ['whole-grain'],
    per100g: n(252, 12.5, 42.7, 3.5, 0.7, 6.0, 455, { transFat: 0, cholesterol: 0 }), source: usda('Bread, whole-wheat, commercially prepared') },
  { id: 'sweet-potato', name: 'Sweet potato', group: 'carb', art: 'sweetpotato', portion: 130, step: 25, gramsPerPiece: 130, pieceName: 'potato', inventoryCategory: 'Vegetables', color: '#E07B39',
    per100g: n(90, 2.0, 20.7, 0.2, 0.05, 3.3, 36, PLANT), source: usda('Sweet potato, cooked, baked in skin, without salt') },
  { id: 'potato', name: 'Boiled potatoes', group: 'carb', art: 'sweetpotato', portion: 120, step: 20, inventoryCategory: 'Vegetables', color: '#E6D7A3',
    per100g: n(86, 1.7, 20.0, 0.1, 0.03, 1.8, 5, PLANT), source: usda('Potatoes, boiled, cooked without skin, flesh, without salt (SR 170440)') },
  { id: 'udon', name: 'Udon noodles', group: 'carb', art: 'noodles', portion: 180, step: 20, inventoryCategory: 'Grains & Carbs', color: '#EFE6CF',
    per100g: n(131, 4.0, 27.5, 0.2, 0.03, 0, 161, PLANT), source: comp('USDA Noodles, japanese, somen, cooked (SR 168909) — plain wheat noodles of the same make-up; udon has no separate USDA entry') },
  { id: 'oatmeal', name: 'Oatmeal (cooked)', group: 'carb', art: 'oatmeal', portion: 230, step: 30, inventoryCategory: 'Grains & Carbs', color: '#E8D6B2', tags: ['soluble-fiber', 'whole-grain'],
    per100g: n(71, 2.5, 12.0, 1.5, 0.31, 1.7, 4, PLANT), source: usda('Cereals, oats, regular and quick, cooked with water, without salt') },
  { id: 'oats-rolled', name: 'Rolled oats (dry)', group: 'carb', art: 'oatmeal', portion: 45, step: 5, inventoryCategory: 'Grains & Carbs', color: '#E4D1A8', tags: ['soluble-fiber', 'whole-grain'],
    per100g: n(379, 13.2, 67.7, 6.5, 1.11, 10.1, 6, PLANT), source: usda('Oats, whole grain, rolled, old fashioned') },
  { id: 'barley', name: 'Pearl barley (cooked)', group: 'carb', art: 'barley', portion: 150, step: 25, inventoryCategory: 'Grains & Carbs', color: '#D9C39A', tags: ['soluble-fiber', 'whole-grain'],
    per100g: n(123, 2.3, 28.2, 0.4, 0.09, 3.8, 3, PLANT), source: usda('Barley, pearled, cooked') },
  { id: 'pasta-ww', name: 'Whole-wheat spaghetti (cooked)', group: 'carb', art: 'pasta', portion: 180, step: 20, inventoryCategory: 'Grains & Carbs', color: '#C99E63', tags: ['whole-grain'],
    per100g: n(124, 5.3, 26.5, 0.5, 0.1, 4.5, 3, PLANT), source: usda('Spaghetti, whole-wheat, cooked') },
  { id: 'pancake', name: 'Pancakes', group: 'carb', art: 'pancake', portion: 114, step: 38, gramsPerPiece: 38, pieceName: 'pancake', inventoryCategory: 'Grains & Carbs', color: '#E3B26B',
    per100g: n(227, 6.4, 28.3, 9.7, 2.1, 0.8, 439), source: usda('Pancakes, plain, prepared from recipe') },
  { id: 'banana-bread', name: 'Banana bread', group: 'carb', art: 'bananabread', portion: 60, step: 30, gramsPerPiece: 60, pieceName: 'slice', inventoryCategory: 'Grains & Carbs', color: '#9C6A3C',
    per100g: n(326, 4.3, 54.6, 10.5, 2.3, 1.1, 302), source: usda('Bread, banana, prepared from recipe, made with margarine') },
  { id: 'granola', name: 'Granola', group: 'topping', art: 'granola', portion: 30, step: 10, inventoryCategory: 'Pantry Essentials', color: '#C48A45', tags: ['whole-grain'],
    per100g: n(471, 10.0, 64.0, 20.0, 3.7, 5.3, 26), source: usda('Cereals ready-to-eat, granola, homemade (approx.)') },

  // ── Proteins ─────────────────────────────────────────────
  { id: 'chicken-teriyaki', name: 'Chicken teriyaki', group: 'protein', art: 'teriyaki', portion: 110, step: 10, inventoryCategory: 'Meat & Poultry', color: '#8B4A22', tags: ['high-sodium'],
    per100g: n(190, 22.0, 6.5, 8.5, 2.4, 0.1, 520, { addedSugar: 4.5, cholesterol: 90 }), source: comp('USDA chicken thigh meat, roasted (85%) + teriyaki sauce, ready-to-serve (15%)') },
  { id: 'chicken-grilled', name: 'Grilled chicken', group: 'protein', art: 'chicken', portion: 110, step: 10, inventoryCategory: 'Meat & Poultry', color: '#D9B07F',
    per100g: n(165, 31.0, 0, 3.6, 1.0, 0, 74, { addedSugar: 0, cholesterol: 85 }), source: usda('Chicken, broilers or fryers, breast, meat only, cooked, roasted') },
  { id: 'salmon', name: 'Grilled salmon', group: 'protein', art: 'salmon', portion: 100, step: 10, inventoryCategory: 'Seafood', color: '#E9825B', tags: ['omega-3', 'fish'],
    per100g: n(206, 22.1, 0, 12.4, 2.5, 0, 61, { addedSugar: 0, cholesterol: 63 }), source: usda('Fish, salmon, Atlantic, farmed, cooked, dry heat') },
  { id: 'shrimp-garlic', name: 'Garlic shrimp', group: 'protein', art: 'shrimp', portion: 100, step: 10, inventoryCategory: 'Seafood', color: '#F0906A', tags: ['fish'],
    per100g: n(135, 19.5, 2.0, 5.3, 0.8, 0.1, 330, { addedSugar: 0, cholesterol: 175 }), source: comp('USDA shrimp, cooked, moist heat (90%) + olive oil (4%) + garlic (4%) + salt') },
  { id: 'beef-yakiniku', name: 'Beef yakiniku', group: 'protein', art: 'beef', portion: 100, step: 10, inventoryCategory: 'Meat & Poultry', color: '#6B3524', tags: ['high-sat-fat'],
    per100g: n(245, 23.0, 5.0, 14.5, 5.8, 0.1, 450, { addedSugar: 3.5, cholesterol: 80 }), source: comp('USDA beef, short plate/sirloin, grilled (88%) + yakiniku sauce (soy, sugar, sesame) (12%)') },
  { id: 'tofu', name: 'Tofu (firm)', group: 'protein', art: 'tofu', portion: 120, step: 20, inventoryCategory: 'Eggs & Dairy', color: '#F3EEDC', tags: ['plant-protein', 'legume'],
    per100g: n(144, 17.3, 2.8, 8.7, 1.26, 2.3, 14, PLANT), source: usda('Tofu, raw, firm, prepared with calcium sulfate') },
  { id: 'egg', name: 'Eggs', group: 'protein', art: 'egg', portion: 100, step: 50, gramsPerPiece: 50, pieceName: 'egg', inventoryCategory: 'Eggs & Dairy', color: '#F6C944',
    per100g: n(155, 12.6, 1.1, 10.6, 3.3, 0, 124, { addedSugar: 0, cholesterol: 373 }), source: usda('Egg, whole, cooked, hard-boiled') },
  { id: 'egg-scrambled', name: 'Scrambled eggs', group: 'protein', art: 'scrambled', portion: 100, step: 50, gramsPerPiece: 50, pieceName: 'egg', inventoryCategory: 'Eggs & Dairy', color: '#F4D15E',
    per100g: n(149, 10.0, 1.6, 11.0, 3.3, 0, 145, { cholesterol: 277 }), source: usda('Egg, whole, cooked, scrambled') },
  { id: 'chicken-katsu', name: 'Chicken katsu', group: 'protein', art: 'chicken', portion: 110, step: 10, inventoryCategory: 'Meat & Poultry', color: '#C98B45',
    per100g: n(219, 24.6, 6.0, 10.0, 1.58, 0.2, 318, { cholesterol: 80 }), source: usda('Chicken breast, fried, coated, prepared skinless, coating eaten, from raw (FNDDS 2705975)') },
  { id: 'gyoza', name: 'Gyoza', group: 'protein', art: 'generic', portion: 100, step: 25, gramsPerPiece: 25, pieceName: 'dumpling', inventoryCategory: 'Frozen', color: '#D8B57A',
    per100g: n(173, 7.9, 12.6, 10.2, 2.0, 1.3, 419, { transFat: 0.02, cholesterol: 16 }), source: comp('USDA Potsticker or wonton, pork and vegetable (SR 169773) 95% + canola oil for pan-frying (SR 172336) 5%') },
  { id: 'tamagoyaki', name: 'Tamagoyaki', group: 'protein', art: 'egg', portion: 60, step: 20, gramsPerPiece: 30, pieceName: 'slice', inventoryCategory: 'Eggs & Dairy', color: '#F2CB55',
    per100g: n(192, 11.6, 0.9, 15.8, 3.85, 0, 228, { cholesterol: 383 }), source: comp('USDA Egg omelet or scrambled egg, made with oil (FNDDS 2707200); the sugar and dashi in tamagoyaki are not included') },
  { id: 'smoked-salmon', name: 'Smoked salmon', group: 'protein', art: 'smokedsalmon', portion: 50, step: 10, inventoryCategory: 'Seafood', color: '#EE8C6A', tags: ['omega-3', 'fish', 'high-sodium'],
    per100g: n(117, 18.3, 0, 4.3, 0.93, 0, 2000, { addedSugar: 0, cholesterol: 23 }), source: usda('Fish, salmon, chinook, smoked (lox)') },
  { id: 'cod', name: 'Baked cod', group: 'protein', art: 'cod', portion: 120, step: 10, inventoryCategory: 'Seafood', color: '#F4EFE6', tags: ['fish'],
    per100g: n(105, 22.8, 0, 0.9, 0.17, 0, 78, { addedSugar: 0, cholesterol: 55 }), source: usda('Fish, cod, Atlantic, cooked, dry heat') },
  { id: 'lentils', name: 'Lentils (cooked)', group: 'protein', art: 'lentils', portion: 120, step: 20, inventoryCategory: 'Pantry Essentials', color: '#9A6B3B', tags: ['legume', 'soluble-fiber', 'plant-protein'],
    per100g: n(116, 9.0, 20.1, 0.4, 0.05, 7.9, 2, PLANT), source: usda('Lentils, mature seeds, cooked, boiled, without salt') },
  { id: 'chickpeas', name: 'Chickpeas (cooked)', group: 'protein', art: 'chickpeas', portion: 120, step: 20, inventoryCategory: 'Pantry Essentials', color: '#D9B072', tags: ['legume', 'soluble-fiber', 'plant-protein'],
    per100g: n(164, 8.9, 27.4, 2.6, 0.27, 7.6, 7, PLANT), source: usda('Chickpeas (garbanzo beans), mature seeds, cooked, boiled, without salt') },
  { id: 'cheddar', name: 'Cheddar cheese', group: 'dairy', art: 'cheese', portion: 20, step: 10, inventoryCategory: 'Eggs & Dairy', color: '#F1B23E', tags: ['high-sat-fat', 'high-sodium'],
    per100g: n(403, 22.9, 3.4, 33.3, 18.9, 0, 621, { cholesterol: 99 }), source: usda('Cheese, cheddar') },

  // ── Vegetables ───────────────────────────────────────────
  { id: 'broccoli', name: 'Broccoli', group: 'vegetable', art: 'broccoli', portion: 80, step: 20, inventoryCategory: 'Vegetables', color: '#4F7A2B',
    per100g: n(35, 2.4, 7.2, 0.4, 0.08, 3.3, 41, PLANT), source: usda('Broccoli, cooked, boiled, drained, without salt') },
  { id: 'bok-choy', name: 'Bok choy', group: 'vegetable', art: 'bokchoy', portion: 80, step: 20, inventoryCategory: 'Vegetables', color: '#7FA552',
    per100g: n(12, 1.6, 1.8, 0.2, 0.02, 1.0, 34, PLANT), source: usda('Cabbage, chinese (pak-choi), cooked, boiled, drained, without salt') },
  { id: 'spinach', name: 'Spinach', group: 'vegetable', art: 'spinach', portion: 60, step: 20, inventoryCategory: 'Vegetables', color: '#3F6B2A',
    per100g: n(23, 3.0, 3.8, 0.3, 0.04, 2.4, 70, PLANT), source: usda('Spinach, cooked, boiled, drained, without salt') },
  { id: 'carrot', name: 'Carrots', group: 'vegetable', art: 'carrot', portion: 60, step: 20, inventoryCategory: 'Vegetables', color: '#E8762C', tags: ['soluble-fiber'],
    per100g: n(35, 0.8, 8.2, 0.2, 0.03, 3.0, 58, PLANT), source: usda('Carrots, cooked, boiled, drained, without salt') },
  { id: 'cucumber-salad', name: 'Cucumber salad', group: 'vegetable', art: 'cucumber', portion: 70, step: 10, inventoryCategory: 'Vegetables', color: '#8DB565',
    per100g: n(30, 0.7, 6.0, 0.2, 0.02, 0.5, 150, { transFat: 0, cholesterol: 0, addedSugar: 2.5 }), source: comp('USDA cucumber, with peel, raw (90%) + rice vinegar, sugar, pinch of salt') },
  { id: 'edamame', name: 'Edamame', group: 'vegetable', art: 'edamame', portion: 60, step: 20, inventoryCategory: 'Frozen', color: '#6E9E3A', tags: ['legume', 'plant-protein'],
    per100g: n(121, 11.9, 8.9, 5.2, 0.62, 5.2, 6, PLANT), source: usda('Edamame, frozen, prepared') },
  { id: 'mixed-veg', name: 'Mixed vegetables', group: 'vegetable', art: 'mixedveg', portion: 80, step: 20, inventoryCategory: 'Frozen', color: '#D8A43A',
    per100g: n(65, 2.9, 13.1, 0.2, 0.03, 4.4, 35, PLANT), source: usda('Vegetables, mixed, frozen, cooked, boiled, drained, without salt') },
  { id: 'tomato', name: 'Tomato', group: 'vegetable', art: 'tomato', portion: 60, step: 20, gramsPerPiece: 120, pieceName: 'tomato', inventoryCategory: 'Vegetables', color: '#D8452B',
    per100g: n(18, 0.9, 3.9, 0.2, 0.03, 1.2, 5, PLANT), source: usda('Tomatoes, red, ripe, raw') },
  { id: 'avocado', name: 'Avocado', group: 'vegetable', art: 'avocado', portion: 70, step: 10, gramsPerPiece: 150, pieceName: 'avocado', inventoryCategory: 'Fruits', color: '#8AA13F', tags: ['soluble-fiber'],
    per100g: n(160, 2.0, 8.5, 14.7, 2.1, 6.7, 7, PLANT), source: usda('Avocados, raw, all commercial varieties') },
  { id: 'mushroom', name: 'Shiitake mushrooms', group: 'vegetable', art: 'mushroom', portion: 60, step: 20, inventoryCategory: 'Vegetables', color: '#7A5438',
    per100g: n(56, 1.6, 14.4, 0.2, 0.05, 2.1, 4, PLANT), source: usda('Mushrooms, shiitake, cooked, without salt') },
  { id: 'bell-pepper', name: 'Red bell pepper', group: 'vegetable', art: 'pepper', portion: 60, step: 20, gramsPerPiece: 120, pieceName: 'pepper', inventoryCategory: 'Vegetables', color: '#C9341F',
    per100g: n(31, 1.0, 6.0, 0.3, 0.03, 2.1, 4, PLANT), source: usda('Peppers, sweet, red, raw') },
  { id: 'cabbage', name: 'Cabbage', group: 'vegetable', art: 'cabbage', portion: 70, step: 20, inventoryCategory: 'Vegetables', color: '#B9CE8C',
    per100g: n(25, 1.3, 5.8, 0.1, 0.03, 2.5, 18, PLANT), source: usda('Cabbage, raw') },
  { id: 'onion', name: 'Onion', group: 'vegetable', art: 'onion', portion: 40, step: 10, gramsPerPiece: 110, pieceName: 'onion', inventoryCategory: 'Vegetables', color: '#E5C9A2',
    per100g: n(40, 1.1, 9.3, 0.1, 0.04, 1.7, 4, PLANT), source: usda('Onions, raw') },
  { id: 'garlic', name: 'Garlic', group: 'pantry', art: 'garlic', portion: 6, step: 3, gramsPerPiece: 3, pieceName: 'clove', inventoryCategory: 'Vegetables', color: '#EFE6D6',
    per100g: n(149, 6.4, 33.1, 0.5, 0.09, 2.1, 17, PLANT), source: usda('Garlic, raw') },
  { id: 'ginger', name: 'Ginger', group: 'pantry', art: 'ginger', portion: 5, step: 5, inventoryCategory: 'Vegetables', color: '#D8B26A',
    per100g: n(80, 1.8, 17.8, 0.8, 0.2, 2.0, 13, PLANT), source: usda('Ginger root, raw') },
  { id: 'lettuce', name: 'Lettuce', group: 'vegetable', art: 'lettuce', portion: 20, step: 10, inventoryCategory: 'Vegetables', color: '#9CC26A',
    per100g: n(15, 1.4, 2.9, 0.2, 0.02, 1.3, 28, PLANT), source: usda('Lettuce, green leaf, raw') },

  // ── Fruits & sides ───────────────────────────────────────
  { id: 'kiwi', name: 'Kiwi', group: 'fruit', art: 'kiwi', portion: 70, step: 35, gramsPerPiece: 70, pieceName: 'kiwi', inventoryCategory: 'Fruits', color: '#8AA537',
    per100g: n(61, 1.1, 14.7, 0.5, 0.03, 3.0, 3, PLANT), source: usda('Kiwifruit, green, raw') },
  { id: 'orange', name: 'Orange', group: 'fruit', art: 'orange', portion: 90, step: 30, gramsPerPiece: 130, pieceName: 'orange', inventoryCategory: 'Fruits', color: '#F0902A', tags: ['soluble-fiber'],
    per100g: n(47, 0.9, 11.8, 0.1, 0.02, 2.4, 0, PLANT), source: usda('Oranges, raw, all commercial varieties') },
  { id: 'grapes', name: 'Grapes', group: 'fruit', art: 'grapes', portion: 80, step: 20, inventoryCategory: 'Fruits', color: '#7D3F6E',
    per100g: n(69, 0.7, 18.1, 0.2, 0.05, 0.9, 2, PLANT), source: usda('Grapes, red or green, raw') },
  { id: 'mango', name: 'Mango', group: 'fruit', art: 'mango', portion: 80, step: 20, inventoryCategory: 'Fruits', color: '#F4B23C',
    per100g: n(60, 0.8, 15.0, 0.4, 0.09, 1.6, 1, PLANT), source: usda('Mangos, raw') },
  { id: 'papaya', name: 'Papaya', group: 'fruit', art: 'papaya', portion: 80, step: 20, inventoryCategory: 'Fruits', color: '#F08A45',
    per100g: n(43, 0.5, 10.8, 0.3, 0.08, 1.7, 8, PLANT), source: usda('Papayas, raw') },
  { id: 'berries', name: 'Berries', group: 'fruit', art: 'berries', portion: 70, step: 10, inventoryCategory: 'Fruits', color: '#4A4E8A',
    per100g: n(57, 0.7, 14.5, 0.3, 0.03, 2.4, 1, PLANT), source: usda('Blueberries, raw') },
  { id: 'strawberry', name: 'Strawberries', group: 'fruit', art: 'strawberry', portion: 80, step: 20, inventoryCategory: 'Fruits', color: '#D6322E', tags: ['soluble-fiber'],
    per100g: n(32, 0.7, 7.7, 0.3, 0.02, 2.0, 1, PLANT), source: usda('Strawberries, raw') },
  { id: 'banana', name: 'Banana', group: 'fruit', art: 'banana', portion: 60, step: 20, gramsPerPiece: 118, pieceName: 'banana', inventoryCategory: 'Fruits', color: '#F2D35B',
    per100g: n(89, 1.1, 22.8, 0.3, 0.11, 2.6, 1, PLANT), source: usda('Bananas, raw') },
  { id: 'apple', name: 'Apple', group: 'fruit', art: 'apple', portion: 90, step: 30, gramsPerPiece: 180, pieceName: 'apple', inventoryCategory: 'Fruits', color: '#C8402F', tags: ['soluble-fiber'],
    per100g: n(52, 0.3, 13.8, 0.2, 0.03, 2.4, 1, PLANT), source: usda('Apples, raw, with skin') },
  { id: 'lemon', name: 'Lemon', group: 'fruit', art: 'lemon', portion: 15, step: 5, gramsPerPiece: 85, pieceName: 'lemon', inventoryCategory: 'Fruits', color: '#F2D23C',
    per100g: n(29, 1.1, 9.3, 0.3, 0.04, 2.8, 2, PLANT), source: usda('Lemons, raw, without peel') },
  { id: 'greek-yoghurt', name: 'Greek yoghurt', group: 'side', art: 'yoghurt', portion: 150, step: 25, inventoryCategory: 'Eggs & Dairy', color: '#FAF7F0',
    per100g: n(59, 10.2, 3.6, 0.4, 0.12, 0, 36, { addedSugar: 0, cholesterol: 5 }), source: usda('Yogurt, Greek, plain, nonfat') },
  { id: 'nuts', name: 'Nuts (almonds & walnuts)', group: 'side', art: 'nuts', portion: 20, step: 5, inventoryCategory: 'Pantry Essentials', color: '#A9733F', tags: ['soluble-fiber'],
    per100g: n(616, 18.2, 17.6, 57.6, 4.97, 9.6, 2, PLANT), source: comp('USDA almonds, raw (50%) + walnuts, english (50%)') },
  { id: 'kimchi', name: 'Kimchi', group: 'side', art: 'cabbage', portion: 40, step: 10, inventoryCategory: 'Condiments & Sauces', color: '#C8412B', tags: ['high-sodium'],
    per100g: n(15, 1.1, 2.4, 0.5, 0.07, 1.6, 498, { cholesterol: 0 }), source: usda('Cabbage, kimchi (SR 170392)') },
  { id: 'tsukemono', name: 'Japanese pickles', group: 'side', art: 'cabbage', portion: 30, step: 10, inventoryCategory: 'Condiments & Sauces', color: '#5F7F2E', tags: ['high-sodium'],
    per100g: n(30, 1.6, 5.7, 0.1, 0.01, 3.1, 277, { transFat: 0, cholesterol: 0 }), source: comp('USDA Cabbage, japanese style, fresh, pickled (SR 169890), used for leafy tsukemono') },
  { id: 'chia', name: 'Chia seeds', group: 'topping', art: 'chia', portion: 10, step: 5, inventoryCategory: 'Pantry Essentials', color: '#5C5650', tags: ['soluble-fiber'],
    per100g: n(486, 16.5, 42.1, 30.7, 3.33, 34.4, 16, PLANT), source: usda('Seeds, chia seeds, dried') },
  { id: 'milk', name: 'Milk (1% low-fat)', group: 'dairy', art: 'milk', portion: 150, step: 25, inventoryCategory: 'Eggs & Dairy', color: '#FBFAF5',
    per100g: n(42, 3.4, 5.0, 1.0, 0.63, 0, 44, { addedSugar: 0, cholesterol: 5 }), source: usda('Milk, lowfat, fluid, 1% milkfat') },
  { id: 'soy-milk', name: 'Soy milk (unsweetened)', group: 'dairy', art: 'milk', portion: 150, step: 25, inventoryCategory: 'Eggs & Dairy', color: '#F3EBD8', tags: ['plant-protein'],
    per100g: n(33, 2.9, 1.7, 1.6, 0.2, 0.4, 37, { ...PLANT }), source: usda('Soymilk, unsweetened, plain') },
  { id: 'butter', name: 'Butter', group: 'dairy', art: 'butter', portion: 7, step: 3, inventoryCategory: 'Eggs & Dairy', color: '#F6DF8C', tags: ['high-sat-fat'],
    per100g: n(717, 0.9, 0.1, 81.1, 51.4, 0, 643, { transFat: 3.3, cholesterol: 215 }), source: usda('Butter, salted') },
  { id: 'peanut-butter', name: 'Peanut butter', group: 'pantry', art: 'peanutbutter', portion: 16, step: 8, inventoryCategory: 'Pantry Essentials', color: '#B57B3E',
    per100g: n(588, 25.1, 19.6, 50.4, 10.3, 6.0, 459, { cholesterol: 0 }), source: usda('Peanut butter, smooth style, with salt') },

  // ── Sauces & toppings ────────────────────────────────────
  { id: 'sauce-sesame', name: 'Sesame dressing', group: 'sauce', art: 'sauce-sesame', portion: 15, step: 5, inventoryCategory: 'Condiments & Sauces', color: '#D9B98A', tags: ['high-sodium'],
    per100g: n(443, 3.1, 8.6, 45.2, 6.2, 1.0, 1000), source: usda('Salad dressing, sesame seed dressing, regular') },
  { id: 'sauce-teriyaki', name: 'Teriyaki sauce', group: 'sauce', art: 'sauce-teriyaki', portion: 15, step: 5, inventoryCategory: 'Condiments & Sauces', color: '#4A2614', tags: ['high-sodium'],
    per100g: n(89, 5.9, 15.6, 0, 0, 0.1, 3833, { transFat: 0, cholesterol: 0, addedSugar: 14.2 }), source: usda('Sauce, teriyaki, ready-to-serve') },
  { id: 'sauce-garlic', name: 'Garlic sauce', group: 'sauce', art: 'sauce-garlic', portion: 10, step: 5, inventoryCategory: 'Condiments & Sauces', color: '#F2E7C9',
    per100g: n(420, 1.6, 8.0, 42.0, 5.8, 0.5, 400, { transFat: 0, cholesterol: 0, addedSugar: 0 }), source: comp('USDA olive oil (45%) + garlic, raw (25%) + lemon juice & water (30%) + salt') },
  { id: 'sauce-lemon', name: 'Lemon dressing', group: 'sauce', art: 'sauce-lemon', portion: 10, step: 5, inventoryCategory: 'Condiments & Sauces', color: '#EAD77A',
    per100g: n(450, 0.2, 3.0, 49.0, 6.8, 0.1, 250, { transFat: 0, cholesterol: 0, addedSugar: 1 }), source: comp('USDA olive oil (50%) + lemon juice (45%) + mustard, salt') },
  { id: 'soy-sauce', name: 'Soy sauce', group: 'sauce', art: 'sauce-soy', portion: 10, step: 5, inventoryCategory: 'Condiments & Sauces', color: '#2E1A10', tags: ['high-sodium'],
    per100g: n(53, 8.1, 4.9, 0.6, 0.07, 0.8, 5493, PLANT), source: usda('Soy sauce made from soy and wheat (shoyu)') },
  { id: 'miso', name: 'Miso', group: 'sauce', art: 'miso', portion: 15, step: 5, inventoryCategory: 'Condiments & Sauces', color: '#B98A4E', tags: ['high-sodium'],
    per100g: n(199, 11.7, 25.4, 6.0, 1.0, 5.4, 3728, { transFat: 0, cholesterol: 0 }), source: usda('Miso') },
  { id: 'olive-oil', name: 'Olive oil', group: 'pantry', art: 'oil', portion: 10, step: 5, inventoryCategory: 'Pantry Essentials', color: '#B7A23A',
    per100g: n(884, 0, 0, 100, 13.8, 0, 2, PLANT), source: usda('Oil, olive, salad or cooking') },
  { id: 'honey', name: 'Honey', group: 'topping', art: 'honey', portion: 10, step: 5, inventoryCategory: 'Pantry Essentials', color: '#E0A526',
    per100g: n(304, 0.3, 82.4, 0, 0, 0.2, 4, { transFat: 0, cholesterol: 0, addedSugar: 82.1 }), source: usda('Honey (counted as added sugar)') },
  { id: 'maple-syrup', name: 'Maple syrup', group: 'topping', art: 'syrup', portion: 15, step: 5, inventoryCategory: 'Pantry Essentials', color: '#A4581E',
    per100g: n(260, 0, 67.0, 0.1, 0.01, 0, 12, { transFat: 0, cholesterol: 0, addedSugar: 60.5 }), source: usda('Syrups, maple (counted as added sugar)') },
  { id: 'sesame-seeds', name: 'Sesame seeds', group: 'topping', art: 'sesame', portion: 4, step: 2, inventoryCategory: 'Pantry Essentials', color: '#EFE1BF',
    per100g: n(573, 17.7, 23.5, 49.7, 7.0, 11.8, 11, PLANT), source: usda('Seeds, sesame seeds, whole, dried') },
  { id: 'spring-onion', name: 'Spring onions', group: 'topping', art: 'springonion', portion: 6, step: 3, inventoryCategory: 'Vegetables', color: '#6FA348',
    per100g: n(32, 1.8, 7.3, 0.2, 0.03, 2.6, 16, PLANT), source: usda('Onions, spring or scallions, raw') },
  { id: 'fried-shallots', name: 'Fried shallots', group: 'topping', art: 'shallots', portion: 5, step: 2, inventoryCategory: 'Pantry Essentials', color: '#B4692C',
    per100g: n(560, 5.0, 45.0, 40.0, 9.0, 4.0, 50, { cholesterol: 0 }), source: comp('USDA shallots, raw, fried in vegetable/palm oil (approx. 40% oil uptake)') },
]

export const FOOD_MAP: Record<string, Food> = Object.fromEntries(FOODS.map((f) => [f.id, f]))
export const getFood = (id?: string): Food | undefined => (id ? FOOD_MAP[id] : undefined)

/** Very small fuzzy matcher so free-text grocery lines link to a reference food. */
export function guessFoodId(name: string): string | undefined {
  const q = name.trim().toLowerCase()
  if (!q) return undefined
  const exact = FOODS.find((f) => f.name.toLowerCase() === q)
  if (exact) return exact.id
  const aliases: Record<string, string> = {
    rice: 'rice-white', 'white rice': 'rice-white', 'brown rice': 'rice-brown', soba: 'soba', noodles: 'soba', udon: 'udon', potato: 'potato', potatoes: 'potato', gyoza: 'gyoza', dumplings: 'gyoza', katsu: 'chicken-katsu', 'chicken katsu': 'chicken-katsu', kimchi: 'kimchi', pickles: 'tsukemono', tsukemono: 'tsukemono', tamagoyaki: 'tamagoyaki',
    sourdough: 'sourdough', bread: 'bread-ww', 'whole wheat': 'bread-ww', oats: 'oats-rolled', oatmeal: 'oats-rolled',
    chicken: 'chicken-grilled', 'chicken breast': 'chicken-grilled', 'chicken thigh': 'chicken-teriyaki', salmon: 'salmon', shrimp: 'shrimp-garlic', prawn: 'shrimp-garlic',
    beef: 'beef-yakiniku', tofu: 'tofu', egg: 'egg', eggs: 'egg', broccoli: 'broccoli', 'bok choy': 'bok-choy', 'pak choi': 'bok-choy', spinach: 'spinach',
    carrot: 'carrot', carrots: 'carrot', cucumber: 'cucumber-salad', edamame: 'edamame', kiwi: 'kiwi', orange: 'orange', grapes: 'grapes', mango: 'mango',
    papaya: 'papaya', blueberries: 'berries', berries: 'berries', strawberries: 'strawberry', yoghurt: 'greek-yoghurt', yogurt: 'greek-yoghurt',
    almonds: 'nuts', walnuts: 'nuts', nuts: 'nuts', banana: 'banana', bananas: 'banana', apple: 'apple', apples: 'apple', avocado: 'avocado', tomato: 'tomato', tomatoes: 'tomato',
    milk: 'milk', 'soy milk': 'soy-milk', butter: 'butter', cheese: 'cheddar', cheddar: 'cheddar', honey: 'honey', 'soy sauce': 'soy-sauce', miso: 'miso',
    'olive oil': 'olive-oil', garlic: 'garlic', ginger: 'ginger', onion: 'onion', 'spring onion': 'spring-onion', scallion: 'spring-onion', lemon: 'lemon',
    mushrooms: 'mushroom', shiitake: 'mushroom', 'bell pepper': 'bell-pepper', pepper: 'bell-pepper', cabbage: 'cabbage', lettuce: 'lettuce', lentils: 'lentils',
    chickpeas: 'chickpeas', barley: 'barley', spaghetti: 'pasta-ww', pasta: 'pasta-ww', cod: 'cod', 'smoked salmon': 'smoked-salmon', granola: 'granola',
    chia: 'chia', 'peanut butter': 'peanut-butter', 'sweet potato': 'sweet-potato', 'maple syrup': 'maple-syrup', 'sesame seeds': 'sesame-seeds',
  }
  if (aliases[q]) return aliases[q]
  const hit = Object.keys(aliases)
    .sort((a, b) => b.length - a.length)
    .find((k) => q.includes(k))
  return hit ? aliases[hit] : FOODS.find((f) => f.name.toLowerCase().includes(q))?.id
}
