import { ImagePlus, Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Difficulty, MealSlot, Recipe, RecipeIngredient, Substitution, Unit } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { Button, IconButton } from '@/components/ui/Button'
import { Field } from '@/components/ui/bits'
import { FOODS, getFood, guessFoodId } from '@/data/foods'
import { UNITS } from '@/utils/units'
import { uid } from '@/utils/id'
import { fileToDataUrl } from '@/utils/image'
import { cx } from '@/utils/format'
import { useToast } from '@/components/ui/Toast'

const empty = (): Recipe => ({
  id: uid('r_'), name: '', description: '', prepMin: 10, cookMin: 15, difficulty: 'Easy', servings: 2,
  ingredients: [{ id: uid('ri'), name: '', amount: 100, unit: 'g' }], steps: [''], substitutions: [], mealTypes: ['dinner'], tags: [],
  origin: 'user', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
})

export function RecipeForm({ open, onClose, onSave, recipe }: { open: boolean; onClose: () => void; onSave: (r: Recipe) => void; recipe?: Recipe | null }) {
  const [r, setR] = useState<Recipe>(empty)
  const [errors, setErrors] = useState<string[]>([])
  const toast = useToast()
  useEffect(() => {
    if (open) {
      setR(recipe ? structuredClone(recipe) : empty())
      setErrors([])
    }
  }, [open, recipe])

  const setIng = (id: string, p: Partial<RecipeIngredient>) => setR((x) => ({ ...x, ingredients: x.ingredients.map((i) => (i.id === id ? { ...i, ...p } : i)) }))
  const setSub = (k: number, p: Partial<Substitution>) => setR((x) => ({ ...x, substitutions: x.substitutions.map((s, i) => (i === k ? { ...s, ...p } : s)) }))

  const submit = () => {
    const e: string[] = []
    if (!r.name.trim()) e.push('Recipe name is required.')
    const ings = r.ingredients.filter((i) => i.name.trim())
    if (!ings.length) e.push('Add at least one ingredient.')
    if (ings.some((i) => !(i.amount > 0))) e.push('Ingredient amounts must be greater than 0.')
    if (!(r.servings >= 1)) e.push('Servings must be at least 1.')
    if (r.prepMin < 0 || r.cookMin < 0) e.push('Times cannot be negative.')
    if (!r.mealTypes.length) e.push('Choose at least one meal type.')
    setErrors(e)
    if (e.length) return
    onSave({
      ...r,
      name: r.name.trim(),
      ingredients: ings,
      steps: r.steps.map((s) => s.trim()).filter(Boolean),
      substitutions: r.substitutions.filter((s) => s.ingredient.trim() && s.swap.trim()),
      origin: r.origin === 'library' ? 'library' : r.origin,
    })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={recipe ? `Edit ${recipe.name}` : 'Create a recipe'}
      eyebrow="Recipe collection"
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>{recipe ? 'Save recipe' : 'Create recipe'}</Button>
        </>
      }
    >
      {errors.length > 0 && (
        <ul className="mb-4 rounded-xl bg-tomato-soft p-3 text-sm text-tomato-deep" role="alert">
          {errors.map((e) => <li key={e}>• {e}</li>)}
        </ul>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <Field label="Name">
            <input className="input" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Miso-glazed salmon" />
          </Field>
          <Field label="Short description">
            <textarea className="input min-h-[60px]" value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })} />
          </Field>
          <div className="grid grid-cols-4 gap-2">
            <Field label="Prep (min)"><input type="number" min={0} className="input" value={r.prepMin} onChange={(e) => setR({ ...r, prepMin: e.target.valueAsNumber || 0 })} /></Field>
            <Field label="Cook (min)"><input type="number" min={0} className="input" value={r.cookMin} onChange={(e) => setR({ ...r, cookMin: e.target.valueAsNumber || 0 })} /></Field>
            <Field label="Serves"><input type="number" min={1} className="input" value={r.servings} onChange={(e) => setR({ ...r, servings: e.target.valueAsNumber || 1 })} /></Field>
            <Field label="Difficulty">
              <select className="input" value={r.difficulty} onChange={(e) => setR({ ...r, difficulty: e.target.value as Difficulty })}>
                {['Easy', 'Medium', 'Involved'].map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
          </div>
          <div>
            <span className="label">Meal types</span>
            <div className="flex flex-wrap gap-1.5">
              {(['breakfast', 'lunch', 'dinner', 'snack'] as MealSlot[]).map((m) => {
                const on = r.mealTypes.includes(m)
                return (
                  <button type="button" key={m} onClick={() => setR({ ...r, mealTypes: on ? r.mealTypes.filter((x) => x !== m) : [...r.mealTypes, m] })} className={cx('chip capitalize', on ? 'border-charcoal bg-charcoal text-paper' : 'border-beige bg-paper')}>
                    {m}
                  </button>
                )
              })}
            </div>
          </div>
          <Field label="Tags" hint="Comma separated">
            <input className="input" value={r.tags.join(', ')} onChange={(e) => setR({ ...r, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })} />
          </Field>
          <div>
            <span className="label">Photo</span>
            <div className="flex items-center gap-3">
              {r.image && <img src={r.image} alt="" className="h-16 w-16 rounded-xl object-cover" />}
              <label className="chip cursor-pointer border-beige bg-paper py-1.5 hover:bg-linen">
                <ImagePlus size={13} /> {r.image ? 'Replace' : 'Upload'}
                <input type="file" accept="image/*" hidden onChange={async (e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (!f) return
                  try { setR({ ...r, image: await fileToDataUrl(f, 900) }) } catch (er) { toast({ tone: 'error', title: 'Photo not added', body: (er as Error).message }) }
                }} />
              </label>
              {r.image && <button className="text-xs text-tomato" onClick={() => setR({ ...r, image: undefined })}>Remove</button>}
            </div>
            <p className="mt-1 text-[11px] text-muted">Without a photo, 6AMBOX draws the dish from its ingredients.</p>
          </div>
          <Field label="Notes">
            <textarea className="input min-h-[60px]" value={r.notes ?? ''} onChange={(e) => setR({ ...r, notes: e.target.value })} />
          </Field>
        </div>
        <div className="space-y-5">
          <div>
            <span className="label">Ingredients · link to a reference food for matching & nutrition</span>
            <div className="space-y-2">
              {r.ingredients.map((i) => (
                <div key={i.id} className="grid grid-cols-[1fr_70px_72px_28px] gap-1.5">
                  <div className="col-span-4 grid grid-cols-[1fr_1fr] gap-1.5 sm:col-span-1 sm:grid-cols-1">
                    <input className="input" placeholder="Ingredient" value={i.name} onChange={(e) => setIng(i.id, { name: e.target.value })} onBlur={() => !i.foodId && i.name && setIng(i.id, { foodId: guessFoodId(i.name) })} aria-label="Ingredient name" />
                    <select className="input py-1 text-xs" value={i.foodId ?? ''} onChange={(e) => setIng(i.id, { foodId: e.target.value || undefined, name: i.name || getFood(e.target.value)?.name || '' })} aria-label="Reference food">
                      <option value="">no nutrition link</option>
                      {FOODS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  </div>
                  <input type="number" min={0} step="any" className="input" value={Number.isFinite(i.amount) ? i.amount : ''} onChange={(e) => setIng(i.id, { amount: e.target.valueAsNumber })} aria-label="Amount" />
                  <select className="input" value={i.unit} onChange={(e) => setIng(i.id, { unit: e.target.value as Unit })} aria-label="Unit">
                    {UNITS.map((u) => <option key={u}>{u}</option>)}
                  </select>
                  <IconButton label="Remove ingredient" onClick={() => setR({ ...r, ingredients: r.ingredients.filter((x) => x.id !== i.id) })}><X size={14} /></IconButton>
                  <label className="col-span-4 -mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                    <input type="checkbox" className="accent-tomato" checked={!!i.optional} onChange={(e) => setIng(i.id, { optional: e.target.checked })} /> optional
                  </label>
                </div>
              ))}
              <Button size="sm" icon={<Plus size={13} />} onClick={() => setR({ ...r, ingredients: [...r.ingredients, { id: uid('ri'), name: '', amount: 100, unit: 'g' }] })}>Ingredient</Button>
            </div>
          </div>
          <div>
            <span className="label">Steps</span>
            <ol className="space-y-2">
              {r.steps.map((s, k) => (
                <li key={k} className="flex gap-2">
                  <span className="mt-2 font-mono text-xs text-tomato">{k + 1}.</span>
                  <textarea className="input min-h-[44px]" value={s} onChange={(e) => setR({ ...r, steps: r.steps.map((x, j) => (j === k ? e.target.value : x)) })} aria-label={`Step ${k + 1}`} />
                  <IconButton label="Remove step" onClick={() => setR({ ...r, steps: r.steps.filter((_, j) => j !== k) })}><X size={14} /></IconButton>
                </li>
              ))}
            </ol>
            <Button size="sm" className="mt-2" icon={<Plus size={13} />} onClick={() => setR({ ...r, steps: [...r.steps, ''] })}>Step</Button>
          </div>
          <div>
            <span className="label">Substitutions</span>
            {r.substitutions.map((s, k) => (
              <div key={k} className="mb-2 grid grid-cols-[1fr_1fr_28px] gap-1.5">
                <input className="input" placeholder="Instead of…" value={s.ingredient} onChange={(e) => setSub(k, { ingredient: e.target.value })} />
                <input className="input" placeholder="use…" value={s.swap} onChange={(e) => setSub(k, { swap: e.target.value })} />
                <IconButton label="Remove substitution" onClick={() => setR({ ...r, substitutions: r.substitutions.filter((_, j) => j !== k) })}><X size={14} /></IconButton>
                <input className="input col-span-2 text-xs" placeholder="Why (optional)" value={s.why ?? ''} onChange={(e) => setSub(k, { why: e.target.value })} />
              </div>
            ))}
            <Button size="sm" icon={<Plus size={13} />} onClick={() => setR({ ...r, substitutions: [...r.substitutions, { ingredient: '', swap: '' }] })}>Substitution</Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
