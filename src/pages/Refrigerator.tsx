import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Check, Grid3x3, LayoutList, Minus, Pencil, Plus, Refrigerator as FridgeIcon, Search, ShoppingBasket, Trash2, Utensils } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { InventoryCategory, InventoryItem, StorageLocation } from '@/types'
import { InventoryForm, CATEGORIES, LOCATIONS } from '@/components/inventory/InventoryForm'
import { FoodThumb } from '@/components/food/FoodThumb'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Badge, EmptyState, Field, PageHeader, Tabs } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { useStore } from '@/store/AppStore'
import { daysUntil, expiryLabel, fmtDate } from '@/utils/date'
import { expiringSoon, isLowStock, toShoppingItems } from '@/utils/matching'
import { fmtMoney, cx } from '@/utils/format'
import { getFood } from '@/data/foods'
import { prettyQty } from '@/utils/units'
import { useNavigate } from '@/hooks/useRoute'

type Sort = 'expiry' | 'name' | 'recent' | 'quantity'
const toneClass = {
  expired: 'bg-charcoal text-paper',
  urgent: 'bg-tomato text-paper',
  soon: 'bg-mustard text-charcoal',
  ok: 'bg-olive-soft text-olive-deep',
  none: 'bg-linen text-muted',
}

function stepFor(i: InventoryItem) {
  if (i.unit === 'g' || i.unit === 'ml') return i.quantity >= 500 ? 50 : 10
  if (i.unit === 'kg' || i.unit === 'l') return 0.1
  return 1
}

export default function Refrigerator() {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<InventoryCategory | 'all'>('all')
  const [loc, setLoc] = useState<StorageLocation | 'all'>('all')
  const [sort, setSort] = useState<Sort>('expiry')
  const [view, setView] = useState<'grid' | 'shelves'>('grid')
  const [showEmpty, setShowEmpty] = useState(false)
  const [editing, setEditing] = useState<InventoryItem | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [using, setUsing] = useState<InventoryItem | null>(null)
  const [useAmount, setUseAmount] = useState(0)
  const [del, setDel] = useState<InventoryItem | null>(null)
  const [filter, setFilter] = useState<'all' | 'expiring' | 'low'>('all')

  const inv = data.inventory
  const soon = useMemo(() => expiringSoon(inv, 3), [inv])
  const low = useMemo(() => inv.filter(isLowStock), [inv])
  const value = inv.reduce((s, i) => s + (i.quantity > 0 ? i.price ?? 0 : 0), 0)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    let l = inv.filter(
      (i) =>
        (showEmpty || i.quantity > 0 || filter === 'low') &&
        (cat === 'all' || i.category === cat) &&
        (loc === 'all' || i.location === loc) &&
        (!needle || i.name.toLowerCase().includes(needle) || i.notes?.toLowerCase().includes(needle) || i.category.toLowerCase().includes(needle)),
    )
    if (filter === 'expiring') l = l.filter((i) => soon.includes(i))
    if (filter === 'low') l = l.filter(isLowStock)
    const by: Record<Sort, (a: InventoryItem, b: InventoryItem) => number> = {
      expiry: (a, b) => (daysUntil(a.expirationDate) ?? 9999) - (daysUntil(b.expirationDate) ?? 9999),
      name: (a, b) => a.name.localeCompare(b.name),
      recent: (a, b) => b.purchaseDate.localeCompare(a.purchaseDate),
      quantity: (a, b) => a.quantity - b.quantity,
    }
    return [...l].sort(by[sort])
  }, [inv, q, cat, loc, sort, showEmpty, filter, soon])

  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c, inv.filter((i) => i.category === c && i.quantity > 0).length])), [inv])

  const restockLow = () => {
    const r = store.addShopping(
      toShoppingItems(
        low.map((i) => ({ name: i.name, foodId: i.foodId, amount: Math.max(i.lowStockAt ?? 1, 1) * 2 - i.quantity, unit: i.unit, category: i.category })),
        'low-stock',
      ),
    )
    toast({ tone: 'success', title: 'Low-stock items added to shopping list', body: `${r.added} added, ${r.merged} already there`, action: { label: 'Open list', onClick: () => nav('grocery') } })
  }

  const card = (i: InventoryItem) => {
    const ex = expiryLabel(i.expirationDate)
    const lowS = isLowStock(i)
    const empty = i.quantity <= 0
    return (
      <motion.article key={i.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={cx('card group relative flex flex-col overflow-hidden', empty && 'opacity-60')}>
        <div className="relative flex items-center justify-center bg-linen/60 pb-2 pt-4">
          {i.image ? <img src={i.image} alt="" className="h-24 w-24 rounded-full object-cover" /> : <FoodThumb foodId={i.foodId} size={96} kind="raw" />}
          <span className={cx('absolute left-2.5 top-2.5 rounded-full px-2 py-0.5 font-mono text-[10px]', toneClass[ex.tone])}>{ex.text}</span>
          {lowS && <span className="absolute right-2.5 top-2.5 rounded-full bg-tomato-soft px-2 py-0.5 text-[10px] font-semibold text-tomato-deep">Low</span>}
        </div>
        <div className="flex flex-1 flex-col p-3.5">
          <p className="font-display text-[17px] font-semibold leading-tight">{i.name}</p>
          <p className="mt-0.5 text-[11px] text-muted">
            {i.category} · {i.location}
          </p>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center rounded-full border border-beige">
              <IconButton label={`Less ${i.name}`} className="h-7 w-7" onClick={() => store.adjustQuantity(i.id, -stepFor(i))} disabled={empty}>
                <Minus size={13} />
              </IconButton>
              <span className="min-w-[4.2rem] text-center font-mono text-xs tabular-nums">
                {prettyQty(i.quantity)} {i.unit}
              </span>
              <IconButton label={`More ${i.name}`} className="h-7 w-7" onClick={() => store.adjustQuantity(i.id, stepFor(i))}>
                <Plus size={13} />
              </IconButton>
            </div>
            {i.price !== undefined && <span className="font-mono text-[11px] text-muted">{fmtMoney(i.price, data.settings.currency)}</span>}
          </div>
          {i.lowStockAt !== undefined && (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-linen">
              <div className={cx('h-full', lowS ? 'bg-tomato' : 'bg-olive')} style={{ width: `${Math.min(100, (i.quantity / Math.max(i.lowStockAt * 3, 0.01)) * 100)}%` }} />
            </div>
          )}
          {i.notes && <p className="mt-2 line-clamp-2 text-xs italic text-ink/70">{i.notes}</p>}
          <p className="mt-auto pt-3 font-mono text-[10px] text-muted">Bought {fmtDate(i.purchaseDate)}</p>
          <div className="mt-2 flex gap-1 border-t border-beige/70 pt-2">
            <button
              onClick={() => {
                setUsing(i)
                setUseAmount(i.quantity)
              }}
              disabled={empty}
              className="flex flex-1 items-center justify-center gap-1 rounded-full py-1 text-xs font-medium text-olive-deep hover:bg-olive-soft disabled:opacity-40"
            >
              <Utensils size={12} /> Use
            </button>
            <IconButton label={`Edit ${i.name}`} onClick={() => { setEditing(i); setFormOpen(true) }}>
              <Pencil size={14} />
            </IconButton>
            <IconButton label={`Delete ${i.name}`} onClick={() => setDel(i)}>
              <Trash2 size={14} />
            </IconButton>
          </div>
        </div>
      </motion.article>
    )
  }

  return (
    <div>
      <PageHeader
        number="04"
        jp="冷蔵庫の中身"
        title={
          <>
            My <em className="font-normal italic text-olive">Refrigerator</em>
          </>
        }
        intro="Everything in the fridge, freezer and pantry: quantities, dates and what needs using first. Cooking a saved recipe deducts from here automatically."
        actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => { setEditing(null); setFormOpen(true) }}>Add ingredient</Button>}
      />

      {/* Summary strip */}
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: 'Items in stock', value: inv.filter((i) => i.quantity > 0).length, sub: `${CATEGORIES.filter((c) => counts[c]).length} categories`, onClick: () => setFilter('all') },
          { label: 'Expiring ≤ 3 days', value: soon.length, sub: soon.slice(0, 2).map((i) => i.name).join(', ') || 'All fresh', tone: soon.length ? 'text-tomato' : 'text-olive', onClick: () => setFilter('expiring') },
          { label: 'Low stock', value: low.length, sub: low.slice(0, 2).map((i) => i.name).join(', ') || 'Well stocked', tone: low.length ? 'text-mustard' : 'text-olive', onClick: () => setFilter('low') },
          { label: 'Stock value', value: fmtMoney(value, data.settings.currency), sub: 'purchase prices of items in stock' },
        ].map((s) => (
          <button key={s.label} onClick={s.onClick} className="card p-4 text-left transition hover:-translate-y-0.5">
            <p className="eyebrow">{s.label}</p>
            <p className={cx('mt-1 font-display text-3xl font-semibold', s.tone)}>{s.value}</p>
            <p className="truncate text-xs text-muted">{s.sub}</p>
          </button>
        ))}
      </div>

      {soon.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-tomato/30 bg-tomato-soft/60 p-4 sm:flex-row sm:items-center">
          <AlertTriangle className="shrink-0 text-tomato" />
          <div className="flex-1 text-sm">
            <strong>Use soon:</strong>{' '}
            {soon.map((i, k) => (
              <span key={i.id}>
                {i.name} <span className="font-mono text-xs text-tomato-deep">({expiryLabel(i.expirationDate).text.toLowerCase()})</span>
                {k < soon.length - 1 ? ', ' : ''}
              </span>
            ))}
          </div>
          <Button size="sm" variant="ink" onClick={() => nav('cook')}>Find recipes</Button>
        </div>
      )}

      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search ingredients, notes…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search inventory" />
        </div>
        <select className="input lg:w-40" value={loc} onChange={(e) => setLoc(e.target.value as StorageLocation | 'all')} aria-label="Location">
          <option value="all">All locations</option>
          {LOCATIONS.map((l) => <option key={l}>{l}</option>)}
        </select>
        <select className="input lg:w-44" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="expiry">Sort: expiry first</option>
          <option value="name">Sort: name</option>
          <option value="recent">Sort: recently bought</option>
          <option value="quantity">Sort: lowest quantity</option>
        </select>
        <Tabs value={view} onChange={setView} options={[{ value: 'grid', label: <Grid3x3 size={14} /> }, { value: 'shelves', label: <LayoutList size={14} /> }]} />
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-1.5">
        <button onClick={() => setCat('all')} className={cx('chip', cat === 'all' ? 'border-charcoal bg-charcoal text-paper' : 'border-beige bg-paper hover:bg-linen')}>All</button>
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={cx('chip', cat === c ? 'border-charcoal bg-charcoal text-paper' : 'border-beige bg-paper hover:bg-linen')}>
            {c} <span className="font-mono opacity-60">{counts[c]}</span>
          </button>
        ))}
        <span className="mx-2 h-4 w-px bg-beige" />
        {filter !== 'all' && (
          <Badge tone="tomato">
            {filter === 'expiring' ? 'Expiring soon' : 'Low stock'}
            <button onClick={() => setFilter('all')} aria-label="Clear filter" className="ml-1">×</button>
          </Badge>
        )}
        <label className="ml-auto flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" className="accent-tomato" checked={showEmpty} onChange={(e) => setShowEmpty(e.target.checked)} /> Show used-up items
        </label>
        {low.length > 0 && (
          <Button size="sm" icon={<ShoppingBasket size={13} />} onClick={restockLow}>
            Restock low items
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={<FridgeIcon size={40} />}
          title={inv.length ? 'Nothing matches' : 'Your fridge is empty'}
          body={inv.length ? 'Try clearing the search or filters.' : 'Add ingredients by hand, or record a grocery trip to stock up automatically.'}
          action={<Button variant="primary" icon={<Plus size={15} />} onClick={() => { setEditing(null); setFormOpen(true) }}>Add ingredient</Button>}
        />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          <AnimatePresence>{list.map((i) => card(i))}</AnimatePresence>
        </div>
      ) : (
        <div className="space-y-6">
          {LOCATIONS.map((l) => {
            const here = list.filter((i) => i.location === l)
            if (!here.length) return null
            return (
              <section key={l} className={cx('rounded-[26px] border p-5', l === 'Freezer' ? 'border-[#B9CBD0] bg-[#EEF3F2]' : l === 'Pantry' ? 'border-sand bg-[#F3E9D7]' : 'border-beige bg-paper/70')}>
                <h3 className="mb-3 flex items-baseline gap-2 text-xl font-semibold">
                  {l} <span className="font-mono text-xs text-muted">{here.length} items</span>
                </h3>
                <div className="scroll-thin flex gap-3 overflow-x-auto border-b-[6px] border-[#D8CCB6] pb-3">
                  {here.map((i) => {
                    const ex = expiryLabel(i.expirationDate)
                    return (
                      <button key={i.id} onClick={() => { setEditing(i); setFormOpen(true) }} className="flex w-28 shrink-0 flex-col items-center rounded-xl p-2 text-center hover:bg-paper">
                        {i.image ? <img src={i.image} alt="" className="h-16 w-16 rounded-full object-cover" /> : <FoodThumb foodId={i.foodId} size={64} kind="raw" />}
                        <span className="mt-1 line-clamp-2 text-xs font-medium">{i.name}</span>
                        <span className="font-mono text-[10px] text-muted">{prettyQty(i.quantity)} {i.unit}</span>
                        <span className={cx('mt-1 rounded-full px-1.5 font-mono text-[9px]', toneClass[ex.tone])}>{ex.text}</span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <InventoryForm
        open={formOpen}
        item={editing}
        onClose={() => setFormOpen(false)}
        onSave={(d) => {
          store.saveInventoryItem(d)
          setFormOpen(false)
          toast({ tone: 'success', title: editing ? 'Ingredient updated' : 'Added to your kitchen', body: d.name })
        }}
      />

      <Modal
        open={!!using}
        onClose={() => setUsing(null)}
        title={`Use ${using?.name ?? ''}`}
        eyebrow="Mark as used"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setUsing(null)}>Cancel</Button>
            <Button
              variant="olive"
              icon={<Check size={15} />}
              disabled={!(useAmount > 0)}
              onClick={() => {
                if (!using) return
                store.adjustQuantity(using.id, -Math.min(useAmount, using.quantity))
                toast({ tone: 'success', title: `Used ${prettyQty(useAmount)} ${using.unit} of ${using.name}` })
                setUsing(null)
              }}
            >
              Mark used
            </Button>
          </>
        }
      >
        {using && (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              In stock: {prettyQty(using.quantity)} {using.unit}
              {getFood(using.foodId) ? ` · linked to ${getFood(using.foodId)!.name}` : ''}
            </p>
            <Field label={`Amount used (${using.unit})`} error={useAmount > using.quantity ? 'More than you have — it will be set to 0.' : undefined}>
              <input type="number" className="input" min={0} step="any" value={Number.isFinite(useAmount) ? useAmount : ''} onChange={(e) => setUseAmount(e.target.valueAsNumber)} />
            </Field>
            <div className="flex gap-1.5">
              {[0.25, 0.5, 1].map((f) => (
                <button key={f} className="chip border-beige bg-paper hover:bg-linen" onClick={() => setUseAmount(Math.round(using.quantity * f * 100) / 100)}>
                  {f === 1 ? 'All of it' : `${f * 100}%`}
                </button>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        title="Remove from inventory?"
        message={`“${del?.name}” will be deleted. Use “Mark used” instead if you simply finished it.`}
        onConfirm={() => {
          if (!del) return
          store.deleteInventoryItem(del.id)
          toast({ tone: 'success', title: 'Removed', body: del.name })
        }}
      />
    </div>
  )
}
