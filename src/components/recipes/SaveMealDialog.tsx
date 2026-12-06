import { useEffect, useState } from 'react'
import type { MealSlot } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field, Stars } from '@/components/ui/bits'
import { cx } from '@/utils/format'

export interface SaveMealValues {
  name: string
  notes: string
  mealTypes: MealSlot[]
  rating: number
  archive: boolean
  asNew: boolean
}

export function SaveMealDialog({ open, onClose, onSave, initial, editing, kind }: {
  open: boolean
  onClose: () => void
  onSave: (v: SaveMealValues) => void
  initial: Partial<SaveMealValues>
  editing: boolean
  kind: 'bento' | 'breakfast'
}) {
  const [v, setV] = useState<SaveMealValues>({ name: '', notes: '', mealTypes: [kind === 'bento' ? 'lunch' : 'breakfast'], rating: 0, archive: false, asNew: false })
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (open) {
      setV({ name: '', notes: '', mealTypes: [kind === 'bento' ? 'lunch' : 'breakfast'], rating: 0, archive: false, asNew: false, ...initial })
      setError(undefined)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = () => {
    if (!v.name.trim()) return setError('Give your creation a name.')
    if (v.name.trim().length > 60) return setError('Keep the name under 60 characters.')
    if (!v.mealTypes.length) return setError('Choose at least one meal type.')
    onSave({ ...v, name: v.name.trim() })
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={kind === 'bento' ? 'Bento Studio' : 'Breakfast Builder'}
      title={editing ? 'Update saved meal' : 'Save to my collection'}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={submit}>{editing && !v.asNew ? 'Update' : 'Save meal'}</Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Field label="Name" error={error}>
          <input autoFocus className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder={kind === 'bento' ? 'e.g. Tuesday salmon bento' : 'e.g. Berry oat jar'} />
        </Field>
        <div>
          <span className="label">Good for</span>
          <div className="flex flex-wrap gap-1.5">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as MealSlot[]).map((m) => {
              const on = v.mealTypes.includes(m)
              return (
                <button
                  type="button"
                  key={m}
                  onClick={() => setV({ ...v, mealTypes: on ? v.mealTypes.filter((x) => x !== m) : [...v.mealTypes, m] })}
                  className={cx('chip capitalize', on ? 'border-charcoal bg-charcoal text-paper' : 'border-beige bg-paper text-ink hover:bg-linen')}
                >
                  {m}
                </button>
              )
            })}
          </div>
        </div>
        <Field label="Notes">
          <textarea className="input min-h-[80px]" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="Packing tips, who it's for, what to change next time…" />
        </Field>
        <div className="flex items-center justify-between">
          <span className="label mb-0">Your rating</span>
          <Stars value={v.rating} onChange={(rating) => setV({ ...v, rating })} size={20} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={v.archive} onChange={(e) => setV({ ...v, archive: e.target.checked })} className="accent-tomato" />
          Also add today's entry to the Food Archive
        </label>
        {editing && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={v.asNew} onChange={(e) => setV({ ...v, asNew: e.target.checked })} className="accent-tomato" />
            Save as a new copy instead of updating
          </label>
        )}
      </form>
    </Modal>
  )
}
