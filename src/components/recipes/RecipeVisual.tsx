import type { Recipe } from '@/types'
import { PlateArt } from '@/components/food/PlateArt'
import { BentoBox } from '@/components/bento/BentoBox'
import { getBox, getLayout } from '@/data/boxes'
import { getMealAsset } from '@/data/foodAssets'

/** The "photograph" for a recipe: user photo, its bento, a library meal photograph, or an illustrated plating of its ingredients. */
export function RecipeVisual({ recipe, className }: { recipe: Recipe; className?: string }) {
  if (recipe.image) return <img src={recipe.image} alt={recipe.name} className={`h-full w-full object-cover ${className ?? ''}`} />
  if (recipe.bento) {
    const box = getBox(recipe.bento.boxId)
    const layout = getLayout(recipe.bento.boxId, recipe.bento.layoutId)
    return (
      <div className={`linen-bg flex h-full w-full items-center justify-center p-[8%] ${className ?? ''}`}>
        <div className="w-full max-w-[420px]">
          <BentoBox box={box} compartments={layout.compartments} placements={recipe.bento.placements} labels={recipe.bento.compartmentLabels} showLabels={false} />
        </div>
      </div>
    )
  }
  const meal = getMealAsset(recipe.id)
  if (meal) return <img src={meal.path} alt={recipe.name} loading="lazy" className={`h-full w-full object-cover ${className ?? ''}`} />
  return <PlateArt foods={recipe.ingredients.map((i) => i.foodId).filter((x): x is string => !!x)} seed={recipe.id} alt={recipe.name} className={className} />
}
