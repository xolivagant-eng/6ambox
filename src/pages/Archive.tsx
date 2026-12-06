import { motion } from 'framer-motion'
import { Camera, ImagePlus, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ArchiveEntry } from '@/types'
import { PlateArt } from '@/components/food/PlateArt'
import { getMealAsset } from '@/data/foodAssets'
import { NutritionLabel } from '@/components/food/NutritionLabel'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { EmptyState, Field, PageHeader, Stars } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { useStore } from '@/store/AppStore'
import { fmtDate, monthKey, parseISODate, today } from '@/utils/date'
import { fileToDataUrl } from '@/utils/image'
import { recipeNutrition } from '@/utils/nutrition'
import { uid } from '@/utils/id'
import { cx } from '@/utils/format'

const blank = (): ArchiveEntry => ({ id: uid('a_'), name: '', date: today(), artFoods: [], ingredients: [], rating: 0, notes: '', createdAt: new Date().toISOString() })

function EntryForm({ open, entry, onClose }: { open: boolean; entry: ArchiveEntry | null; onClose: () => void }) {
  const store = useStore()
  const toast = useToast()
  const [e, setE] = useState<ArchiveEntry>(blank)
  const [err, setErr] = useState<string>()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (open) {
      setE(entry ? { ...entry } : blank())
      setErr(undefined)
    }
  }, [open, entry])

  const fromRecipe = (id: string) => {
    const r = store.data.recipes.find((x) => x.id === id)
    if (!r) return setE({ ...e, recipeId: undefined })
    setE({
      ...e,
      recipeId: r.id,
      name: e.name || r.name,
      artFoods: r.ingredients.map((i) => i.foodId).filter((x): x is string => !!x),
      ingredients: r.ingredients.map((i) => `${i.name} ${i.amount} ${i.unit}`),
      nutrients: recipeNutrition(r).totals,
      photo: e.photo ?? r.image,
    })
  }

  const save = () => {
    if (!e.name.trim()) return setErr('Give this meal a name.')
    if (!e.date) return setErr('Choose a date.')
    store.saveArchive({ ...e, name: e.name.trim() })
    toast({ tone: 'success', title: entry ? 'Archive entry updated' : 'Added to your archive' })
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={entry ? 'Edit entry' : 'Add to the archive'} eyebrow="Food Archive" size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save</Button></>}>
      <div className="grid gap-5 md:grid-cols-[220px_1fr]">
        <div>
          <label className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-sand bg-linen/40 text-xs text-muted hover:border-tomato">
            {busy ? (
              <span>Processing…</span>
            ) : e.photo ? (
              <img src={e.photo} alt="" className="h-full w-full object-cover" />
            ) : e.artFoods.length ? (
              <PlateArt foods={e.artFoods} seed={e.id} />
            ) : (
              <>
                <Camera size={28} className="mb-2" /> Add a photo
              </>
            )}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (ev) => {
                const f = ev.target.files?.[0]
                ev.target.value = ''
                if (!f) return
                setBusy(true)
                try {
                  setE((x) => ({ ...x, photo: undefined }))
                  const url = await fileToDataUrl(f, 1100, 0.8)
                  setE((x) => ({ ...x, photo: url }))
                } catch (er) {
                  toast({ tone: 'error', title: 'Photo not added', body: (er as Error).message })
                } finally {
                  setBusy(false)
                }
              }}
            />
          </label>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><ImagePlus size={12} /> Photos are resized and stored on this device.</p>
          {e.photo && <button className="text-xs text-tomato" onClick={() => setE({ ...e, photo: undefined })}>Remove photo</button>}
        </div>
        <div className="space-y-3">
          {err && <p className="rounded-lg bg-tomato-soft p-2 text-sm text-tomato-deep">{err}</p>}
          <Field label="From a recipe (optional)">
            <select className="input" value={e.recipeId ?? ''} onChange={(ev) => fromRecipe(ev.target.value)}>
              <option value="">— none —</option>
              {store.data.recipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
          <Field label="Meal name"><input className="input" value={e.name} onChange={(ev) => setE({ ...e, name: ev.target.value })} /></Field>
          <Field label="Prepared on"><input type="date" className="input" max={today()} value={e.date} onChange={(ev) => setE({ ...e, date: ev.target.value })} /></Field>
          <Field label="Ingredients" hint="One per line">
            <textarea className="input min-h-[80px]" value={e.ingredients.join('\n')} onChange={(ev) => setE({ ...e, ingredients: ev.target.value.split('\n') })} />
          </Field>
          <div className="flex items-center justify-between"><span className="label mb-0">Rating</span><Stars value={e.rating} onChange={(rating) => setE({ ...e, rating })} size={20} /></div>
          <Field label="Cooking notes"><textarea className="input min-h-[80px]" value={e.notes ?? ''} onChange={(ev) => setE({ ...e, notes: ev.target.value })} placeholder="What worked, what to change next time" /></Field>
        </div>
      </div>
    </Modal>
  )
}

export default function Archive() {
  const store = useStore()
  const { data } = store
  const [q, setQ] = useState('')
  const [minRating, setMinRating] = useState(0)
  const [month, setMonth] = useState('all')
  const [view, setView] = useState<ArchiveEntry | null>(null)
  const [form, setForm] = useState<{ open: boolean; entry: ArchiveEntry | null }>({ open: false, entry: null })
  const [del, setDel] = useState<ArchiveEntry | null>(null)

  const months = useMemo(() => [...new Set(data.archive.map((a) => monthKey(a.date)))].sort().reverse(), [data.archive])
  const list = useMemo(
    () =>
      [...data.archive]
        .filter((a) => (month === 'all' || monthKey(a.date) === month) && a.rating >= minRating && (!q || a.name.toLowerCase().includes(q.toLowerCase()) || a.notes?.toLowerCase().includes(q.toLowerCase()) || a.ingredients.some((i) => i.toLowerCase().includes(q.toLowerCase()))))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.archive, q, minRating, month],
  )
  const current = view ? data.archive.find((a) => a.id === view.id) ?? null : null

  return (
    <div>
      <PageHeader
        number="09"
        jp="台所の記録"
        title={
          <>
            Food <em className="font-normal italic text-tomato">Archive</em>
          </>
        }
        intro="Your personal cookbook in pictures: every bento, breakfast and dinner worth remembering, with notes for next time."
        actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setForm({ open: true, entry: null })}>Add entry</Button>}
      />
      <div className="mb-6 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search meals, ingredients, notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search archive" />
        </div>
        <select className="input sm:w-44" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
          <option value="all">All months</option>
          {months.map((m) => <option key={m} value={m}>{parseISODate(`${m}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</option>)}
        </select>
        <select className="input sm:w-40" value={minRating} onChange={(e) => setMinRating(Number(e.target.value))} aria-label="Minimum rating">
          <option value={0}>Any rating</option>
          {[3, 4, 5].map((r) => <option key={r} value={r}>{r}★ and up</option>)}
        </select>
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<Camera size={36} />} title={data.archive.length ? 'Nothing matches' : 'Your archive is empty'} body="Save a bento or cook a recipe with “Add to Food Archive” ticked, or add an entry with your own photo." action={<Button variant="primary" onClick={() => setForm({ open: true, entry: null })}>Add entry</Button>} />
      ) : (
        <div className="columns-1 gap-5 sm:columns-2 lg:columns-3 2xl:columns-4">
          {list.map((a, i) => (
            <motion.button
              key={a.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.04, 0.4) }}
              onClick={() => setView(a)}
              className="group mb-5 block w-full break-inside-avoid text-left"
            >
              <div className={cx('overflow-hidden rounded-2xl border border-beige bg-linen', i % 3 === 0 ? 'aspect-[4/5]' : i % 3 === 1 ? 'aspect-square' : 'aspect-[4/3]')}>
                <div className="h-full w-full transition duration-700 group-hover:scale-[1.04]">
                  {a.photo || getMealAsset(a.recipeId) ? <img src={a.photo ?? getMealAsset(a.recipeId)!.path} alt={a.name} loading="lazy" className="h-full w-full object-cover" /> : <PlateArt foods={a.artFoods} seed={a.id} alt={a.name} />}
                </div>
              </div>
              <div className="mt-2.5 flex items-start justify-between gap-2 px-0.5">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-muted">{fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  <p className="font-display text-xl font-semibold leading-tight">{a.name}</p>
                </div>
                <Stars value={a.rating} size={12} />
              </div>
              {a.notes && <p className="mt-1 line-clamp-2 px-0.5 font-display text-sm italic text-ink/75">“{a.notes}”</p>}
            </motion.button>
          ))}
        </div>
      )}

      <Modal open={!!current} onClose={() => setView(null)} title={current?.name ?? ''} eyebrow={current ? fmtDate(current.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''} size="xl">
        {current && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="overflow-hidden rounded-2xl border border-beige">
              {current.photo || getMealAsset(current.recipeId) ? <img src={current.photo ?? getMealAsset(current.recipeId)!.path} alt={current.name} className="w-full object-cover" /> : <div className="aspect-[4/3]"><PlateArt foods={current.artFoods} seed={current.id} /></div>}
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Stars value={current.rating} onChange={(rating) => store.saveArchive({ ...current, rating })} size={22} label="Your rating" />
                <div className="flex gap-1">
                  <Button size="sm" icon={<Pencil size={13} />} onClick={() => { setForm({ open: true, entry: current }); setView(null) }}>Edit</Button>
                  <Button size="sm" variant="danger" icon={<Trash2 size={13} />} onClick={() => setDel(current)}>Delete</Button>
                </div>
              </div>
              {current.notes && <blockquote className="border-l-2 border-tomato pl-4 font-display text-lg italic leading-snug">“{current.notes}”</blockquote>}
              {current.ingredients.filter(Boolean).length > 0 && (
                <div>
                  <p className="eyebrow mb-1">Ingredients</p>
                  <ul className="columns-2 text-sm">{current.ingredients.filter(Boolean).map((i, k) => <li key={k}>· {i}</li>)}</ul>
                </div>
              )}
              {current.recipeId && data.recipes.some((r) => r.id === current.recipeId) && (
                <a href={`#/cook?recipe=${current.recipeId}`} className="inline-block text-sm font-medium text-tomato underline">Open the recipe →</a>
              )}
              {current.nutrients ? <NutritionLabel n={current.nutrients} title="Per serving (est.)" compact /> : <p className="text-xs text-muted">No nutrition data — link this entry to a recipe to see estimates.</p>}
            </div>
          </div>
        )}
      </Modal>
      <EntryForm open={form.open} entry={form.entry} onClose={() => setForm({ open: false, entry: null })} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete this memory?" message={`“${del?.name}” and its photo will be removed from the archive.`} onConfirm={() => { if (del) { store.deleteArchive(del.id); setView(null) } }} />
    </div>
  )
}
