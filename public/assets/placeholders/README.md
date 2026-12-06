# Placeholders

Foods without a photograph in `src/data/food-assets.json` fall back to the illustrated SVG art in
`src/components/food/FoodArt.tsx`, so no placeholder bitmaps are needed. An asset can be listed with
`"status": "placeholder"` to reserve its slot — placeholders are never rendered.
