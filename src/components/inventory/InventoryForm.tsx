import { ImagePlus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { InventoryCategory, InventoryItem, StorageLocation, Unit } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/bits'
import { FOODS, getFood, guessFoodId } from '@/data/foods'
import { UNITS } from '@/utils/units'
import { addDays, today } from '@/utils/date'
import { fileToDataUrl } from '@/utils/image'
import { SHELF_LIFE_DAYS, DEFAULT_LOCATION } from '@/store/AppStore'
import { FoodThumb } from '@/components/food/FoodThumb'
import { useToast } from '@/components/ui/Toast'

export const CATEGORIES: InventoryCategory[] = ['Vegetables', 'Fruits', 'Meat & Poultry', 'Seafood', 'Eggs & Dairy', 'Grains & Carbs', 'Condiments & Sauces', 'Pantry Essentials', 'Frozen']
export const LOCATIONS: StorageLocation[] = ['Fridge', 'Fridge door', 'Freezer', 'Pantry', 'Counter']

type Draft = Omit<InventoryItem, 'id' | 'updatedAt'> & { id?: string }

const blank = (): Draft => ({
  name: '', category: 'Vegetables', quantity: 1, unit: 'pcs', purchaseDate: today(), expirationDate: addDays(today(), 7), location: 'Fridge', price: undefined, notes: '', lowStockAt: undefined,
})

export function InventoryForm({ open, onClose, onSave, item }: { open: boolean; onClose: () => void; onSave: (d: Draft) => void; item?: InventoryItem | null }) {
  const [d, setD] = useState<Draft>(blank)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const toast = useToast()

  useEffect(() => {
    if (open) {
      setD(item ? { ...item } : blank())
      setErrors({})
    }
  }, [open, item])

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))

  const linkFood = (foodId?: string) => {
    const f = getFood(foodId)
    if (!f) return set('foodId', undefined)
    setD((x) => ({
      ...x,
      foodId: f.id,
      name: x.name || f.name,
      category: f.inventoryCategory,
      location: DEFAULT_LOCATION[f.inventoryCategory],
      unit: f.gramsPerPiece && f.pieceName && ['egg', 'kiwi', 'orange', 'apple', 'banana', 'avocado', 'tomato', 'lemon'].includes(f.pieceName) ? 'pcs' : 'g',
      expirationDate: addDays(x.purchaseDate, SHELF_LIFE_DAYS[f.inventoryCategory]),
    }))
  }

  const submit = () => {
    const e: Record<string, string> = {}
    if (!d.name.trim()) e.name = 'Name is required.'
    if (!(d.quantity >= 0)) e.quantity = 'Quantity must be 0 or more.'
    if (d.price !== undefined && d.price < 0) e.price = 'Price cannot be negative.'
    if (d.expirationDate && d.expirationDate < d.purchaseDate) e.expirationDate = 'Expires before it was bought?'
    if (!d.purchaseDate) e.purchaseDate = 'Purchase date is required.'
    setErrors(e)
    if (Object.keys(e).length) return
    onSave({ ...d, name: d.name.trim() })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="My Refrigerator"
      title={item ? `Edit ${item.name}` : 'Add an ingredient'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>{item ? 'Save changes' : 'Add to fridge'}</Button>
        </>
      }
    >
      <form className="grid gap-4 sm:grid-cols-[120px_1fr]" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="flex flex-col items-center gap-2">
          <div className="relative h-28 w-28 overflow-hidden rounded-2xl border border-beige bg-linen">
            {d.image ? <img src={d.image} alt="" className="h-full w-full object-cover" /> : <FoodThumb foodId={d.foodId} size={112} kind="raw" />}
            {d.image && (
              <button type="button" aria-label="Remove photo" onClick={() => set('image', undefined)} className="absolute right-1 top-1 rounded-full bg-paper/90 p-1">
                <X size={12} />
              </button>
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-1 text-xs text-muted hover:text-charcoal">
            <ImagePlus size={13} /> Photo
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                try {
                  set('image', await fileToDataUrl(f, 400, 0.8))
                } catch (err) {
                  toast({ tone: 'error', title: 'Photo not added', body: (err as Error).message })
                }
              }}
            />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" error={errors.name} className="sm:col-span-2">
            <input
              className="input"
              autoFocus
              value={d.name}
              onChange={(e) => set('name', e.target.value)}
              onBlur={() => !d.foodId && d.name && linkFood(guessFoodId(d.name))}
              placeholder="e.g. Baby spinach"
            />
          </Field>
          <Field label="Nutrition reference" hint="Links the item to USDA reference data for matching & nutrition." className="sm:col-span-2">
            <select className="input" value={d.foodId ?? ''} onChange={(e) => linkFood(e.target.value || undefined)}>
              <option value="">— not linked —</option>
              {FOODS.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Category">
            <select className="input" value={d.category} onChange={(e) => set('category', e.target.value as InventoryCategory)}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Storage location">
            <select className="input" value={d.location} onChange={(e) => set('location', e.target.value as StorageLocation)}>
              {LOCATIONS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Quantity" error={errors.quantity}>
              <input type="number" min={0} step="any" className="input" value={Number.isFinite(d.quantity) ? d.quantity : ''} onChange={(e) => set('quantity', e.target.valueAsNumber)} />
            </Field>
            <Field label="Unit">
              <select className="input" value={d.unit} onChange={(e) => set('unit', e.target.value as Unit)}>
                {UNITS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Low-stock alert at" hint="Same unit">
              <input type="number" min={0} step="any" className="input" value={d.lowStockAt ?? ''} onChange={(e) => set('lowStockAt', Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)} />
            </Field>
            <Field label="Price paid" error={errors.price}>
              <input type="number" min={0} step="0.01" className="input" value={d.price ?? ''} onChange={(e) => set('price', Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)} />
            </Field>
          </div>
          <Field label="Purchased" error={errors.purchaseDate}>
            <input type="date" className="input" value={d.purchaseDate} onChange={(e) => set('purchaseDate', e.target.value)} />
          </Field>
          <Field label="Expires" error={errors.expirationDate}>
            <input type="date" className="input" value={d.expirationDate ?? ''} onChange={(e) => set('expirationDate', e.target.value || undefined)} />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <textarea className="input min-h-[64px]" value={d.notes ?? ''} onChange={(e) => set('notes', e.target.value)} placeholder="Brand, opened on…, for Tuesday's bento" />
          </Field>
        </div>
      </form>
    </Modal>
  )
}
