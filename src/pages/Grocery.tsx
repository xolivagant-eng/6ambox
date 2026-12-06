import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, FileImage, PackageCheck, Plus, Receipt, ShoppingCart, Sparkles, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { GroceryPurchase, InventoryCategory, PurchaseLine, ShoppingItem, Unit } from '@/types'
import { CATEGORIES } from '@/components/inventory/InventoryForm'
import { FoodThumb } from '@/components/food/FoodThumb'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Badge, EmptyState, Field, PageHeader, Tabs } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { useStore } from '@/store/AppStore'
import { getFood, guessFoodId } from '@/data/foods'
import { UNITS, prettyQty } from '@/utils/units'
import { addDays, fmtDate, monthKey, parseISODate, today, weekStartOf } from '@/utils/date'
import { fileToDataUrl } from '@/utils/image'
import { fmtMoney, cx } from '@/utils/format'
import { uid } from '@/utils/id'

const CAT_COLORS: Record<InventoryCategory, string> = {
  Vegetables: '#6E7A3C', Fruits: '#C9952E', 'Meat & Poultry': '#8F2A1A', Seafood: '#B93A26', 'Eggs & Dairy': '#CDB896',
  'Grains & Carbs': '#B7683A', 'Condiments & Sauces': '#5B3A24', 'Pantry Essentials': '#7C7166', Frozen: '#6F8F8B',
}

const SOURCE_LABEL: Record<ShoppingItem['source'], string> = { manual: 'added by you', planner: 'from meal plan', recipe: 'for a recipe', bento: 'for a bento', 'low-stock': 'low stock' }

function ShoppingList() {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const [name, setName] = useState('')
  const [qty, setQty] = useState(1)
  const [unit, setUnit] = useState<Unit>('pcs')
  const [category, setCategory] = useState<InventoryCategory>('Vegetables')
  const [err, setErr] = useState<string>()
  const [checkout, setCheckout] = useState(false)
  const [storeName, setStoreName] = useState('')
  const [date, setDate] = useState(today())

  const open = data.shopping.filter((s) => !s.purchased)
  const done = data.shopping.filter((s) => s.purchased)
  const grouped = CATEGORIES.map((c) => ({ c, items: open.filter((s) => s.category === c) })).filter((g) => g.items.length)
  const basketTotal = done.reduce((s, i) => s + (i.price ?? 0), 0)

  const add = () => {
    if (!name.trim()) return setErr('What do you need to buy?')
    if (!(qty > 0)) return setErr('Quantity must be more than 0.')
    const foodId = guessFoodId(name)
    const r = store.addShopping([{ id: uid('s_'), name: name.trim(), foodId, quantity: qty, unit, category: getFood(foodId)?.inventoryCategory ?? category, purchased: false, source: 'manual', addedAt: new Date().toISOString() }])
    setName('')
    setQty(1)
    setErr(undefined)
    if (r.merged) toast({ tone: 'info', title: 'Already on the list — quantity updated' })
  }

  const Row = (s: ShoppingItem) => (
    <motion.li key={s.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="flex items-center gap-3 py-2">
      <button
        onClick={() => store.updateShopping(s.id, { purchased: !s.purchased })}
        aria-label={s.purchased ? `Unmark ${s.name}` : `Mark ${s.name} as purchased`}
        className={cx('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition', s.purchased ? 'border-olive bg-olive text-paper' : 'border-sand hover:border-olive')}
      >
        {s.purchased && <PackageCheck size={14} />}
      </button>
      <FoodThumb foodId={s.foodId} size={34} kind="raw" />
      <div className="min-w-0 flex-1">
        <p className={cx('truncate text-sm font-medium', s.purchased && 'text-muted line-through')}>{s.name}</p>
        <p className="font-mono text-[10px] text-muted">{SOURCE_LABEL[s.source]}</p>
      </div>
      <input
        type="number"
        min={0}
        step="any"
        aria-label={`Quantity of ${s.name}`}
        className="w-16 rounded-lg border border-beige bg-paper px-2 py-1 text-right font-mono text-xs"
        value={s.quantity}
        onChange={(e) => store.updateShopping(s.id, { quantity: Math.max(0, e.target.valueAsNumber || 0) })}
      />
      <select aria-label={`Unit of ${s.name}`} className="rounded-lg border border-beige bg-paper px-1 py-1 font-mono text-xs" value={s.unit} onChange={(e) => store.updateShopping(s.id, { unit: e.target.value as Unit })}>
        {UNITS.map((u) => <option key={u}>{u}</option>)}
      </select>
      {s.purchased && (
        <input
          type="number"
          min={0}
          step="0.01"
          aria-label={`Price of ${s.name}`}
          placeholder="price"
          className="w-20 rounded-lg border border-olive/40 bg-olive-soft/40 px-2 py-1 text-right font-mono text-xs"
          value={s.price ?? ''}
          onChange={(e) => store.updateShopping(s.id, { price: Number.isNaN(e.target.valueAsNumber) ? undefined : Math.max(0, e.target.valueAsNumber) })}
        />
      )}
      <IconButton label={`Remove ${s.name}`} onClick={() => store.removeShopping(s.id)}>
        <X size={14} />
      </IconButton>
    </motion.li>
  )

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="card p-5">
        <form
          className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_80px_90px_170px_auto]"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input className="input col-span-2 sm:col-span-1" placeholder="Add an item… e.g. salmon fillets" value={name} onChange={(e) => setName(e.target.value)} aria-label="Item name" />
          <input className="input" type="number" min={0} step="any" value={Number.isFinite(qty) ? qty : ''} onChange={(e) => setQty(e.target.valueAsNumber)} aria-label="Quantity" />
          <select className="input" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} aria-label="Unit">
            {UNITS.map((u) => <option key={u}>{u}</option>)}
          </select>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value as InventoryCategory)} aria-label="Category">
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <Button type="submit" variant="ink" icon={<Plus size={15} />}>Add</Button>
          {err && <p className="col-span-full text-xs text-tomato">{err}</p>}
        </form>
        {open.length === 0 && done.length === 0 ? (
          <EmptyState icon={<ShoppingCart size={36} />} title="Shopping list is clear" body="Add items here, or generate them from the Weekly Planner, a bento, or low-stock items in the fridge." />
        ) : (
          <div className="space-y-5">
            {grouped.map((g) => (
              <section key={g.c}>
                <p className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: CAT_COLORS[g.c] }} />
                  {g.c}
                </p>
                <ul className="divide-y divide-beige/70">
                  <AnimatePresence initial={false}>{g.items.map(Row)}</AnimatePresence>
                </ul>
              </section>
            ))}
            {done.length > 0 && (
              <section className="rounded-2xl bg-olive-soft/40 p-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-olive-deep">In the basket · enter prices, then check out</p>
                <ul className="divide-y divide-olive/10">
                  <AnimatePresence initial={false}>{done.map(Row)}</AnimatePresence>
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
      <aside className="space-y-4">
        <div className="receipt-edge bg-[#FFFDF7] p-5 font-mono text-xs shadow-[var(--shadow-card)]">
          <p className="text-center font-display text-lg font-black not-italic">Basket</p>
          <div className="my-2 border-t border-dashed border-charcoal/40" />
          <div className="flex justify-between"><span>To buy</span><span>{open.length}</span></div>
          <div className="flex justify-between"><span>In basket</span><span>{done.length}</span></div>
          <div className="flex justify-between font-semibold"><span>Basket total</span><span>{fmtMoney(basketTotal, data.settings.currency)}</span></div>
          <div className="my-2 border-t border-dashed border-charcoal/40" />
          <Button variant="primary" className="w-full font-sans" icon={<PackageCheck size={15} />} disabled={!done.length} onClick={() => setCheckout(true)}>
            Check out & stock fridge
          </Button>
          <p className="mt-2 text-[10px] text-muted">Creates a purchase record and adds the items to My Refrigerator with estimated expiry dates.</p>
        </div>
        <div className="card p-4 text-sm">
          <p className="eyebrow mb-2">Tips</p>
          <ul className="list-disc space-y-1 pl-4 text-xs text-ink/80">
            <li>Tick items as you shop; prices are optional.</li>
            <li>The Weekly Planner can generate this list from your meals.</li>
            <li>Items are matched to USDA reference foods automatically when the name is recognised.</li>
          </ul>
        </div>
      </aside>
      <Modal
        open={checkout}
        onClose={() => setCheckout(false)}
        title="Check out"
        eyebrow="Record this trip"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setCheckout(false)}>Cancel</Button>
            <Button
              variant="primary"
              onClick={() => {
                const n = store.checkoutShopping(storeName.trim(), date)
                setCheckout(false)
                toast({ tone: 'success', title: `${n} items stocked in your fridge`, body: 'Purchase recorded in the journal.' })
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Store">
            <input className="input" value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="e.g. Morning market" />
          </Field>
          <Field label="Date">
            <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <p className="text-xs text-muted">{done.length} items · {fmtMoney(basketTotal, data.settings.currency)}</p>
        </div>
      </Modal>
    </div>
  )
}

function PurchaseEditor({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStore()
  const toast = useToast()
  const newLine = (): PurchaseLine => ({ id: uid('l_'), name: '', category: 'Vegetables', quantity: 1, unit: 'pcs', price: 0 })
  const [storeName, setStoreName] = useState('')
  const [date, setDate] = useState(today())
  const [lines, setLines] = useState<PurchaseLine[]>([newLine()])
  const [receipt, setReceipt] = useState<string>()
  const [toFridge, setToFridge] = useState(true)
  const [err, setErr] = useState<string>()

  const reset = () => {
    setStoreName('')
    setDate(today())
    setLines([newLine()])
    setReceipt(undefined)
    setErr(undefined)
  }
  const setLine = (id: string, patch: Partial<PurchaseLine>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)))

  const save = () => {
    const valid = lines.filter((l) => l.name.trim())
    if (!valid.length && !receipt) return setErr('Add at least one item, or attach a receipt photo.')
    if (valid.some((l) => !(l.quantity > 0) || l.price < 0)) return setErr('Check quantities (> 0) and prices (≥ 0).')
    const p: GroceryPurchase = {
      id: uid('g_'),
      date,
      store: storeName.trim() || 'Grocery trip',
      lines: valid.map((l) => ({ ...l, name: l.name.trim(), foodId: l.foodId ?? guessFoodId(l.name) })),
      receiptImage: receipt,
      extraction: receipt && !valid.length ? 'pending' : 'none',
      addedToInventory: false,
    }
    store.savePurchase(p, toFridge && valid.length > 0)
    toast({ tone: 'success', title: 'Purchase recorded', body: toFridge && valid.length ? `${valid.length} items added to your fridge` : undefined })
    reset()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record a purchase"
      eyebrow="Grocery Journal"
      size="xl"
      footer={
        <>
          <label className="mr-auto flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-tomato" checked={toFridge} onChange={(e) => setToFridge(e.target.checked)} /> Add items to My Refrigerator
          </label>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save}>Save purchase</Button>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[1fr_240px]">
        <div>
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <Field label="Store">
              <input className="input" value={storeName} onChange={(e) => setStoreName(e.target.value)} placeholder="Supermarket" />
            </Field>
            <Field label="Date">
              <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>
          <div className="space-y-2">
            <div className="hidden grid-cols-[1fr_150px_64px_72px_80px_32px] gap-2 px-1 text-[11px] text-muted sm:grid">
              <span>Item</span><span>Category</span><span>Qty</span><span>Unit</span><span>Price</span><span />
            </div>
            {lines.map((l) => (
              <div key={l.id} className="grid grid-cols-2 gap-2 rounded-xl border border-beige p-2 sm:grid-cols-[1fr_150px_64px_72px_80px_32px] sm:border-0 sm:p-0">
                <input
                  className="input col-span-2 sm:col-span-1"
                  placeholder="Item name"
                  value={l.name}
                  onChange={(e) => setLine(l.id, { name: e.target.value })}
                  onBlur={() => {
                    const fid = guessFoodId(l.name)
                    if (fid) setLine(l.id, { foodId: fid, category: getFood(fid)!.inventoryCategory })
                  }}
                  aria-label="Item name"
                />
                <select className="input" value={l.category} onChange={(e) => setLine(l.id, { category: e.target.value as InventoryCategory })} aria-label="Category">
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <input className="input" type="number" min={0} step="any" value={Number.isFinite(l.quantity) ? l.quantity : ''} onChange={(e) => setLine(l.id, { quantity: e.target.valueAsNumber })} aria-label="Quantity" />
                <select className="input" value={l.unit} onChange={(e) => setLine(l.id, { unit: e.target.value as Unit })} aria-label="Unit">
                  {UNITS.map((u) => <option key={u}>{u}</option>)}
                </select>
                <input className="input" type="number" min={0} step="0.01" value={Number.isFinite(l.price) ? l.price : ''} onChange={(e) => setLine(l.id, { price: e.target.valueAsNumber })} aria-label="Price" />
                <IconButton label="Remove line" onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.id !== l.id) : ls))}>
                  <X size={14} />
                </IconButton>
              </div>
            ))}
            <Button size="sm" icon={<Plus size={13} />} onClick={() => setLines((ls) => [...ls, newLine()])}>Add line</Button>
          </div>
          {err && <p className="mt-3 text-sm text-tomato">{err}</p>}
          <p className="mt-3 font-mono text-xs">Total {fmtMoney(lines.reduce((s, l) => s + (l.price || 0), 0), store.data.settings.currency)}</p>
        </div>
        <div>
          <span className="label">Receipt photo</span>
          <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-sand bg-linen/50 text-center text-xs text-muted hover:border-tomato">
            {receipt ? (
              <img src={receipt} alt="Receipt" className="h-full w-full object-cover" />
            ) : (
              <>
                <FileImage size={28} className="mb-2" /> Upload receipt
                <span className="mt-1 px-4 text-[10px]">Stored with the purchase.</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                try {
                  setReceipt(await fileToDataUrl(f, 1000, 0.75))
                } catch (er) {
                  toast({ tone: 'error', title: 'Receipt not attached', body: (er as Error).message })
                }
              }}
            />
          </label>
          {receipt && <button className="mt-1 text-xs text-tomato" onClick={() => setReceipt(undefined)}>Remove photo</button>}
          <p className="mt-2 flex gap-1.5 rounded-xl bg-mustard-soft p-2.5 text-[11px] text-soy">
            <Sparkles size={14} className="shrink-0" /> AI-assisted line extraction is planned for the Supabase version. For now, receipts with no lines are kept as “awaiting extraction”.
          </p>
        </div>
      </div>
    </Modal>
  )
}

function Purchases() {
  const store = useStore()
  const toast = useToast()
  const { data } = store
  const [open, setOpen] = useState<string | null>(null)
  const [editor, setEditor] = useState(false)
  const [del, setDel] = useState<GroceryPurchase | null>(null)
  const [viewReceipt, setViewReceipt] = useState<string | null>(null)
  const cur = data.settings.currency
  const sorted = [...data.purchases].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button variant="primary" icon={<Receipt size={15} />} onClick={() => setEditor(true)}>Record purchase</Button>
      </div>
      {sorted.length === 0 ? (
        <EmptyState icon={<Receipt size={36} />} title="No purchases yet" body="Record a grocery trip to start tracking spending." />
      ) : (
        <ul className="space-y-3">
          {sorted.map((p) => {
            const total = p.lines.reduce((s, l) => s + l.price, 0)
            const isOpen = open === p.id
            return (
              <li key={p.id} className="card overflow-hidden">
                <button className="flex w-full items-center gap-4 p-4 text-left" onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen}>
                  <div className="w-14 shrink-0 text-center">
                    <p className="font-mono text-[10px] uppercase text-muted">{parseISODate(p.date).toLocaleDateString(undefined, { month: 'short' })}</p>
                    <p className="font-display text-2xl font-semibold leading-none">{parseISODate(p.date).getDate()}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{p.store}</p>
                    <p className="truncate text-xs text-muted">{p.lines.map((l) => l.name).join(' · ') || 'Receipt only'}</p>
                  </div>
                  <div className="hidden gap-1 sm:flex">
                    {p.receiptImage && <Badge>receipt</Badge>}
                    {p.extraction === 'pending' && <Badge tone="mustard">awaiting extraction</Badge>}
                    {p.addedToInventory ? <Badge tone="olive">in fridge</Badge> : <Badge>not stocked</Badge>}
                  </div>
                  <span className="font-mono text-sm">{fmtMoney(total, cur)}</span>
                  <ChevronDown size={16} className={cx('transition', isOpen && 'rotate-180')} />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                      <div className="border-t border-beige px-4 pb-4 pt-3">
                        <table className="w-full font-mono text-xs">
                          <tbody>
                            {p.lines.map((l) => (
                              <tr key={l.id} className="border-b border-dashed border-beige">
                                <td className="py-1.5">{l.name}</td>
                                <td className="text-muted">{l.category}</td>
                                <td className="text-right">{prettyQty(l.quantity)} {l.unit}</td>
                                <td className="text-right">{fmtMoney(l.price, cur)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {!p.addedToInventory && p.lines.length > 0 && (
                            <Button size="sm" variant="olive" icon={<PackageCheck size={13} />} onClick={() => toast({ tone: 'success', title: `${store.stockPurchase(p.id)} items added to the fridge` })}>
                              Add to fridge
                            </Button>
                          )}
                          {p.receiptImage && <Button size="sm" icon={<FileImage size={13} />} onClick={() => setViewReceipt(p.receiptImage!)}>View receipt</Button>}
                          <Button size="sm" variant="danger" icon={<Trash2 size={13} />} onClick={() => setDel(p)}>Delete</Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            )
          })}
        </ul>
      )}
      <PurchaseEditor open={editor} onClose={() => setEditor(false)} />
      <Modal open={!!viewReceipt} onClose={() => setViewReceipt(null)} title="Receipt" size="md">
        {viewReceipt && <img src={viewReceipt} alt="Receipt" className="mx-auto max-h-[70vh] rounded-xl" />}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title="Delete purchase?" message="The record is removed from your journal and spending totals. Inventory is not changed." onConfirm={() => del && store.deletePurchase(del.id)} />
    </div>
  )
}

function Spending() {
  const { data } = useStore()
  const cur = data.settings.currency
  const t = today()
  const total = (p: GroceryPurchase) => p.lines.reduce((s, l) => s + l.price, 0)

  const weeks = useMemo(() => {
    const ws = weekStartOf(t)
    return Array.from({ length: 8 }).map((_, i) => {
      const start = addDays(ws, -7 * (7 - i))
      const end = addDays(start, 6)
      const v = data.purchases.filter((p) => p.date >= start && p.date <= end).reduce((s, p) => s + total(p), 0)
      return { label: fmtDate(start), value: Math.round(v * 100) / 100, current: i === 7 }
    })
  }, [data.purchases, t])

  const months = useMemo(() => {
    const d = parseISODate(t)
    return Array.from({ length: 6 }).map((_, i) => {
      const m = new Date(d.getFullYear(), d.getMonth() - (5 - i), 1)
      const key = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`
      const v = data.purchases.filter((p) => monthKey(p.date) === key).reduce((s, p) => s + total(p), 0)
      return { label: m.toLocaleDateString(undefined, { month: 'short' }), value: Math.round(v * 100) / 100, current: i === 5 }
    })
  }, [data.purchases, t])

  const byCat = useMemo(() => {
    const since = addDays(t, -30)
    const m = new Map<InventoryCategory, number>()
    for (const p of data.purchases.filter((p) => p.date >= since)) for (const l of p.lines) m.set(l.category, (m.get(l.category) ?? 0) + l.price)
    return [...m.entries()].map(([c, v]) => ({ c, v })).sort((a, b) => b.v - a.v)
  }, [data.purchases, t])
  const catTotal = byCat.reduce((s, x) => s + x.v, 0)
  const thisWeek = weeks[7].value
  const avgWeek = weeks.slice(0, 7).reduce((s, w) => s + w.value, 0) / 7
  const thisMonth = months[5].value

  const tip = ({ active, payload, label }: { active?: boolean; payload?: readonly { value?: unknown }[]; label?: unknown }) =>
    active && payload?.length ? (
      <div className="rounded-lg border border-beige bg-paper px-3 py-2 text-xs shadow">
        <p className="text-muted">{String(label)}</p>
        <p className="font-mono font-semibold">{fmtMoney(Number(payload[0].value), cur)}</p>
      </div>
    ) : null

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['This week', fmtMoney(thisWeek, cur), thisWeek > avgWeek ? `${fmtMoney(thisWeek - avgWeek, cur)} above average` : 'at or below average'],
          ['Weekly average', fmtMoney(avgWeek, cur), 'previous 7 weeks'],
          ['This month', fmtMoney(thisMonth, cur), `${data.purchases.filter((p) => monthKey(p.date) === monthKey(t)).length} trips`],
          ['Last 30 days', fmtMoney(catTotal, cur), byCat[0] ? `most on ${byCat[0].c.toLowerCase()}` : '—'],
        ].map(([a, b, c]) => (
          <div key={a} className="card p-4">
            <p className="eyebrow">{a}</p>
            <p className="mt-1 font-display text-3xl font-semibold">{b}</p>
            <p className="text-xs text-muted">{c}</p>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {[
          { title: 'Weekly spending', sub: 'last 8 weeks', rows: weeks },
          { title: 'Monthly spending', sub: 'last 6 months', rows: months },
        ].map((ch) => (
          <div key={ch.title} className="card p-5">
            <p className="font-display text-xl font-semibold">{ch.title}</p>
            <p className="mb-3 text-xs text-muted">{ch.sub}</p>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={ch.rows} margin={{ left: -12, right: 4, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="#E2D3BA" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7C7166' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#7C7166' }} axisLine={false} tickLine={false} />
                  <Tooltip content={tip} cursor={{ fill: '#EFE5D4' }} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {ch.rows.map((r, i) => <Cell key={i} fill={r.current ? '#B93A26' : '#CDB896'} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>
      <div className="card p-5">
        <p className="mb-4 font-display text-xl font-semibold">Where the money goes <span className="font-sans text-xs font-normal text-muted">· last 30 days</span></p>
        {byCat.length === 0 ? (
          <p className="text-sm text-muted">No purchases in the last 30 days.</p>
        ) : (
          <>
            <div className="mb-4 flex h-4 overflow-hidden rounded-full">
              {byCat.map((x) => <div key={x.c} style={{ width: `${(x.v / catTotal) * 100}%`, background: CAT_COLORS[x.c] }} title={x.c} />)}
            </div>
            <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
              {byCat.map((x) => (
                <li key={x.c} className="flex items-center gap-2 text-sm">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CAT_COLORS[x.c] }} />
                  <span className="flex-1">{x.c}</span>
                  <span className="font-mono text-xs text-muted">{Math.round((x.v / catTotal) * 100)}%</span>
                  <span className="w-20 text-right font-mono text-xs">{fmtMoney(x.v, cur)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}

export default function Grocery() {
  const { data } = useStore()
  const [tab, setTab] = useState<'list' | 'purchases' | 'spending'>('list')
  return (
    <div>
      <PageHeader
        number="05"
        jp="買い物日記"
        title={
          <>
            Grocery <em className="font-normal italic text-tomato">Journal</em>
          </>
        }
        intro="Plan the shop, tick things off in the aisle, record what you paid, and the fridge stocks itself."
      />
      <Tabs
        className="mb-6"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'list', label: 'Shopping list', count: data.shopping.filter((s) => !s.purchased).length },
          { value: 'purchases', label: 'Purchases', count: data.purchases.length },
          { value: 'spending', label: 'Spending' },
        ]}
      />
      {tab === 'list' ? <ShoppingList /> : tab === 'purchases' ? <Purchases /> : <Spending />}
    </div>
  )
}
