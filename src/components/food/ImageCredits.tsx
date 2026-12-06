import { useMemo, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { FOOD_ASSETS, type FoodAssetType } from '@/data/foodAssets'
import { cx } from '@/utils/format'

const TYPES: { id: FoodAssetType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'cooked', label: 'Cooked cut-outs' },
  { id: 'raw', label: 'Raw ingredients' },
  { id: 'meal', label: 'Meal photography' },
]

/** Credits for every photograph in the shared food asset library (required by CC BY / BY-SA). */
export function ImageCredits({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [type, setType] = useState<FoodAssetType | 'all'>('all')
  const list = useMemo(() => FOOD_ASSETS.filter((a) => type === 'all' || a.type === type), [type])
  return (
    <Modal open={open} onClose={onClose} title="Image credits" eyebrow="Food asset library" size="lg">
      <p className="mb-4 text-sm text-muted">
        Food photographs come from Wikimedia Commons under the licences listed. Cut-outs are adaptations (background removed, cropped, resized); CC BY-SA adaptations are shared under the same licence.
        Nutrition is never read from images — it comes from the food catalogue.
      </p>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {TYPES.map((t) => (
          <button key={t.id} type="button" onClick={() => setType(t.id)} className={cx('chip', type === t.id ? 'border-charcoal bg-charcoal text-paper' : 'border-beige bg-paper')}>
            {t.label}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="rounded-xl bg-linen/60 p-4 text-sm text-muted">No photographs of this type yet — illustrated artwork is shown instead.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className="flex gap-3 rounded-xl border border-beige bg-paper p-2.5">
              <div className={cx('h-14 w-14 shrink-0 overflow-hidden rounded-lg', a.transparent ? 'bg-linen/70 p-1' : '')}>
                <img src={a.path} alt="" loading="lazy" className={cx('h-full w-full', a.transparent ? 'object-contain' : 'object-cover')} />
              </div>
              <div className="min-w-0 text-xs leading-snug">
                <p className="font-medium text-charcoal">{a.name} <span className="font-mono text-[10px] uppercase text-muted">· {a.type}</span></p>
                <p className="truncate text-muted" title={a.source.author}>{a.source.author}</p>
                <p className="text-muted">
                  {a.source.licenseUrl ? <a href={a.source.licenseUrl} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-tomato">{a.source.license}</a> : a.source.license}
                  {' · '}
                  <a href={a.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 hover:text-tomato">source <ExternalLink size={10} /></a>
                </p>
                {a.source.modifications && <p className="text-[10.5px] text-muted/80">{a.source.modifications}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
