import { motion } from 'framer-motion'
import { Droplets, Fish, HeartPulse, Info, Leaf, Pencil, Plus, Trash2, UserPlus, CalendarCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { FamilyMember, IntakeLog, MealSlot, NutrientKey } from '@/types'
import { MemberForm } from '@/components/nutrition/MemberForm'
import { FoodThumb } from '@/components/food/FoodThumb'
import { Button, IconButton } from '@/components/ui/Button'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { Badge, EmptyState, Field, Meter, PageHeader, Stepper, Tabs } from '@/components/ui/bits'
import { useToast } from '@/components/ui/Toast'
import { intakeFromRecipe, useStore } from '@/store/AppStore'
import { addDays, dayIndex, fmtDate, today, weekStartOf } from '@/utils/date'
import { addNutrients, fmtNutrient, NUTRIENT_META, TARGET_KEYS, targetStatus, ZERO } from '@/utils/nutrition'
import { getFood, FOODS } from '@/data/foods'
import { cx } from '@/utils/format'

const SWAPS = [
  ['Butter on toast', 'Avocado or a little olive oil', 'Swaps saturated for unsaturated fat'],
  ['Beef yakiniku', 'Grilled salmon, chicken breast or tofu', 'Less saturated fat; salmon adds omega-3'],
  ['White rice', 'Brown rice or pearl barley', 'More fibre; barley has beta-glucan (soluble fibre)'],
  ['Cream or full-fat yoghurt', 'Plain non-fat Greek yoghurt', 'Keeps protein, drops saturated fat'],
  ['Cheddar in sandwiches', 'Tomato, lettuce & a slice of egg', 'Lower saturated fat and sodium'],
  ['Pastries / fried snacks', 'Nuts, fruit, oat-based bakes', 'Avoids trans fats in some baked/fried goods'],
]

function useMemberData(member?: FamilyMember) {
  const { data } = useStore()
  return useMemo(() => {
    if (!member) return null
    const logs = data.intake.filter((l) => l.memberId === member.id)
    const days = Array.from({ length: 7 }).map((_, i) => addDays(today(), i - 6))
    const perDay = days.map((d) => {
      const n = logs.filter((l) => l.date === d).reduce((acc, l) => addNutrients(acc, l.nutrients), { ...ZERO })
      const water = data.hydration.find((h) => h.memberId === member.id && h.date === d)?.ml ?? 0
      return { date: d, label: fmtDate(d, { weekday: 'short' }), ...n, water }
    })
    const logged = perDay.filter((d) => d.kcal > 0)
    const avg = (k: NutrientKey) => (logged.length ? logged.reduce((s, d) => s + (d[k] ?? 0), 0) / logged.length : 0)
    const bp = data.bp.filter((b) => b.memberId === member.id).sort((a, b) => a.at.localeCompare(b.at))
    return { logs, perDay, avg, logged: logged.length, bp }
  }, [data.intake, data.hydration, data.bp, member])
}

export default function Nutrition() {
  const store = useStore()
  const { data } = store
  const toast = useToast()
  const activeId = data.settings.activeMemberId ?? data.family[0]?.id
  const member = data.family.find((m) => m.id === activeId) ?? data.family[0]
  const md = useMemberData(member)
  const [date, setDate] = useState(today())
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FamilyMember | null>(null)
  const [del, setDel] = useState<FamilyMember | null>(null)
  const [logOpen, setLogOpen] = useState(false)
  const [logRecipe, setLogRecipe] = useState('')
  const [logServ, setLogServ] = useState(1)
  const [logSlot, setLogSlot] = useState<MealSlot>('lunch')
  const [trend, setTrend] = useState<'kcal' | 'satFat' | 'fiber' | 'sodium'>('kcal')
  const [bp, setBp] = useState({ sys: '', dia: '', pulse: '', note: '' })
  const [bpErr, setBpErr] = useState<string>()

  const setActive = (id: string) => store.update((d) => ({ ...d, settings: { ...d.settings, activeMemberId: id } }))

  if (!member || !md)
    return (
      <div>
        <PageHeader number="08" jp="家族の栄養" title="Nutrition Center" />
        <EmptyState title="No family profiles" body="Add a profile for each person you cook for." action={<Button variant="primary" onClick={() => setFormOpen(true)}>Add member</Button>} />
        <MemberForm open={formOpen} onClose={() => setFormOpen(false)} onSave={(m) => { store.saveMember(m); setActive(m.id); setFormOpen(false) }} />
      </div>
    )

  const dayLogs = md.logs.filter((l) => l.date === date)
  const dayTotals = dayLogs.reduce((acc, l) => addNutrients(acc, l.nutrients), { ...ZERO })
  const water = data.hydration.find((h) => h.memberId === member.id && h.date === date)?.ml ?? 0
  const hasChol = member.considerations.includes('high-cholesterol')
  const hasBP = member.considerations.includes('low-blood-pressure')

  const fishThisWeek = md.logs.filter((l) => l.date >= weekStartOf(today()) && data.recipes.find((r) => r.id === l.recipeId)?.ingredients.some((i) => getFood(i.foodId)?.tags?.includes('fish'))).length
  const solubleInStock = data.inventory.filter((i) => i.quantity > 0 && getFood(i.foodId)?.tags?.includes('soluble-fiber'))

  const plannedToday = (() => {
    const ws = weekStartOf(date)
    return (data.plans[ws]?.entries ?? []).filter((e) => e.day === dayIndex(date))
  })()

  const logPlanned = () => {
    let n = 0
    for (const e of plannedToday) {
      const r = data.recipes.find((x) => x.id === e.recipeId)
      if (!r || dayLogs.some((l) => l.recipeId === r.id && l.slot === e.slot)) continue
      const { nutrients, coverage } = intakeFromRecipe(r, 1)
      store.logIntake({ memberId: member.id, date, slot: e.slot, label: r.name, recipeId: r.id, servings: 1, nutrients, coverage })
      n++
    }
    toast({ tone: n ? 'success' : 'info', title: n ? `Logged ${n} planned meal${n > 1 ? 's' : ''}` : 'Planned meals are already logged' })
  }

  const saveLog = () => {
    const r = data.recipes.find((x) => x.id === logRecipe)
    if (!r) return
    const { nutrients, coverage } = intakeFromRecipe(r, logServ)
    store.logIntake({ memberId: member.id, date, slot: logSlot, label: r.name, recipeId: r.id, servings: logServ, nutrients, coverage })
    setLogOpen(false)
    toast({ tone: 'success', title: `Logged for ${member.name}`, body: `${r.name} × ${logServ}` })
  }

  const addBp = () => {
    const s = Number(bp.sys)
    const d = Number(bp.dia)
    const p = bp.pulse ? Number(bp.pulse) : undefined
    if (!(s >= 50 && s <= 260) || !(d >= 30 && d <= 160)) return setBpErr('Enter systolic 50–260 and diastolic 30–160 mmHg.')
    if (d >= s) return setBpErr('Diastolic should be lower than systolic.')
    if (p !== undefined && !(p >= 25 && p <= 220)) return setBpErr('Pulse should be 25–220 bpm.')
    store.addBP({ memberId: member.id, at: new Date().toISOString().slice(0, 16), systolic: s, diastolic: d, pulse: p, note: bp.note.trim() || undefined })
    setBp({ sys: '', dia: '', pulse: '', note: '' })
    setBpErr(undefined)
    toast({ tone: 'success', title: 'Reading saved' })
  }

  const trendTarget = trend === 'kcal' ? member.targets.kcal : trend === 'satFat' ? member.targets.satFat : trend === 'fiber' ? member.targets.fiber : member.targets.sodium

  return (
    <div>
      <PageHeader
        number="08"
        jp="家族の栄養"
        title={
          <>
            Family <em className="font-normal italic text-tomato">Nutrition</em> Center
          </>
        }
        intro="Each person gets their own profile and targets. Logged meals use the same ingredient-based estimates as the rest of 6AMBOX."
        actions={<Button icon={<UserPlus size={15} />} onClick={() => { setEditing(null); setFormOpen(true) }}>Add member</Button>}
      />

      <div className="mb-6 flex items-start gap-2 rounded-2xl border border-beige bg-paper p-3 text-xs text-ink/80">
        <Info size={15} className="mt-0.5 shrink-0 text-mustard" />
        <p>
          All values are <strong>estimates</strong> calculated from ingredient weights and USDA FoodData Central reference data; added sugar and trans fat are only counted where data is available. 6AMBOX is a planning aid, not a medical device, and does not diagnose or treat any condition. Please follow advice from your family's doctor or dietitian.
        </p>
      </div>

      {/* Members */}
      <div className="mb-6 flex flex-wrap gap-3">
        {data.family.map((m) => {
          const on = m.id === member.id
          return (
            <button key={m.id} onClick={() => setActive(m.id)} className={cx('flex items-center gap-3 rounded-2xl border py-2 pl-2 pr-4 text-left transition', on ? 'border-charcoal bg-paper shadow-[var(--shadow-lift)]' : 'border-beige bg-paper/60 hover:bg-paper')}>
              <span className="flex h-10 w-10 items-center justify-center rounded-full font-display text-lg text-paper" style={{ background: m.color }}>{m.name[0]?.toUpperCase()}</span>
              <span>
                <span className="block font-medium">{m.name}{m.age ? <span className="text-xs text-muted"> · {m.age}</span> : null}</span>
                <span className="flex gap-1">
                  {m.considerations.includes('high-cholesterol') && <span className="text-[10px] text-tomato">cholesterol</span>}
                  {m.considerations.includes('low-blood-pressure') && <span className="text-[10px] text-olive">low BP</span>}
                  {!m.considerations.length && <span className="text-[10px] text-muted">{m.targetPreset === 'fda-dv' ? 'FDA DV targets' : 'custom targets'}</span>}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* Day */}
        <section className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">{member.name}'s day</p>
              <input type="date" className="mt-1 rounded-lg bg-transparent font-display text-2xl" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Date" />
            </div>
            <div className="flex flex-wrap gap-2">
              <IconButton label={`Edit ${member.name}`} onClick={() => { setEditing(member); setFormOpen(true) }}><Pencil size={15} /></IconButton>
              <IconButton label={`Delete ${member.name}`} onClick={() => setDel(member)}><Trash2 size={15} /></IconButton>
              {plannedToday.length > 0 && <Button size="sm" icon={<CalendarCheck size={13} />} onClick={logPlanned}>Log planned ({plannedToday.length})</Button>}
              <Button size="sm" variant="ink" icon={<Plus size={13} />} onClick={() => { setLogRecipe(data.recipes[0]?.id ?? ''); setLogServ(1); setLogOpen(true) }}>Log a meal</Button>
            </div>
          </div>
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {TARGET_KEYS.map((k) => {
              const target = member.targets[k as keyof typeof member.targets]
              const v = dayTotals[k] ?? 0
              const st = targetStatus(k, v, target)
              const emphasised = hasChol && (k === 'satFat' || k === 'transFat' || k === 'fiber')
              return (
                <div key={k} className={cx(emphasised && 'rounded-lg bg-tomato-soft/30 p-1.5 -m-1.5')}>
                  <div className="mb-1 flex items-baseline justify-between text-sm">
                    <span>
                      {NUTRIENT_META[k].label}
                      <span className="ml-1 text-[10px] text-muted">{st.kind === 'limit' ? 'limit' : st.kind === 'goal' ? 'goal' : ''}</span>
                    </span>
                    <span className="font-mono text-xs">
                      {fmtNutrient(k, v)} <span className="text-muted">/ {fmtNutrient(k, target)}</span>
                    </span>
                  </div>
                  <Meter value={v} max={target} tone={st.tone} />
                </div>
              )
            })}
          </div>
          <div className="mt-6">
            <p className="eyebrow mb-2">Logged meals</p>
            {dayLogs.length === 0 ? (
              <p className="text-sm text-muted">Nothing logged for this day yet.</p>
            ) : (
              <ul className="divide-y divide-beige/70">
                {dayLogs.map((l: IntakeLog) => {
                  const r = data.recipes.find((x) => x.id === l.recipeId)
                  return (
                    <li key={l.id} className="flex items-center gap-3 py-2">
                      <FoodThumb foodId={r?.ingredients.find((i) => i.foodId)?.foodId} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{l.label} <span className="text-muted">× {l.servings}</span></p>
                        <p className="font-mono text-[10px] capitalize text-muted">{l.slot}{l.coverage < 1 ? ` · ${Math.round(l.coverage * 100)}% of ingredients counted` : ''}</p>
                      </div>
                      <span className="font-mono text-xs">{Math.round(l.nutrients.kcal)} kcal</span>
                      <IconButton label={`Delete log ${l.label}`} onClick={() => store.deleteIntake(l.id)}><Trash2 size={13} /></IconButton>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        <section className="space-y-6">
          {/* Hydration */}
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xl font-semibold"><Droplets size={18} className="text-[#3E7C95]" /> Hydration</h3>
              <span className="font-mono text-xs text-muted">{fmtDate(date)}</span>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative h-28 w-16 overflow-hidden rounded-b-2xl rounded-t-md border-2 border-[#9FB2AE] bg-paper">
                <motion.div className="absolute inset-x-0 bottom-0 bg-[#9CC7D6]" initial={false} animate={{ height: `${Math.min(100, (water / member.targets.waterMl) * 100)}%` }} />
              </div>
              <div className="flex-1">
                <p className="font-display text-3xl">{water.toLocaleString()} <span className="text-base text-muted">/ {member.targets.waterMl.toLocaleString()} ml</span></p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[250, 500].map((ml) => <Button key={ml} size="sm" onClick={() => store.addWater(member.id, date, ml)}>+{ml} ml</Button>)}
                  <Button size="sm" variant="ghost" disabled={!water} onClick={() => store.addWater(member.id, date, -250)}>−250</Button>
                </div>
              </div>
            </div>
            {hasBP && <p className="mt-3 text-xs text-ink/80">Regular fluids and regular, balanced meals are commonly suggested for people with low blood pressure. Ask their doctor about personal fluid and salt needs.</p>}
          </div>

          {/* Trend */}
          <div className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-semibold">Last 7 days</h3>
              <Tabs value={trend} onChange={setTrend} options={[{ value: 'kcal', label: 'kcal' }, { value: 'satFat', label: 'Sat. fat' }, { value: 'fiber', label: 'Fiber' }, { value: 'sodium', label: 'Sodium' }]} />
            </div>
            <div className="h-48">
              <ResponsiveContainer>
                <BarChart data={md.perDay} margin={{ left: -14, right: 6, top: 6 }}>
                  <CartesianGrid vertical={false} stroke="#E2D3BA" strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7C7166' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#7C7166' }} axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => fmtNutrient(trend, Number(v))} cursor={{ fill: '#EFE5D4' }} />
                  <ReferenceLine y={trendTarget} stroke="#B93A26" strokeDasharray="4 4" label={{ value: NUTRIENT_META[trend].kind === 'goal' ? 'goal' : trend === 'kcal' ? 'target' : 'limit', fontSize: 10, fill: '#B93A26', position: 'insideTopRight' }} />
                  <Bar dataKey={trend} fill={trend === 'fiber' ? '#6E7A3C' : trend === 'satFat' ? '#B93A26' : '#CDB896'} radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-1 text-[11px] text-muted">Averages over {md.logged} logged day{md.logged === 1 ? '' : 's'}: {Math.round(md.avg('kcal'))} kcal · sat. fat {md.avg('satFat').toFixed(1)} g · fiber {md.avg('fiber').toFixed(1)} g · sodium {Math.round(md.avg('sodium'))} mg</p>
          </div>
        </section>
      </div>

      {/* Cholesterol */}
      {hasChol && (
        <section className="mt-8 rounded-[26px] border border-tomato/25 bg-paper p-6">
          <div className="mb-5 flex items-center gap-3">
            <HeartPulse className="text-tomato" />
            <div>
              <h2 className="text-2xl font-semibold">Cholesterol-conscious eating</h2>
              <p className="text-sm text-muted">For {member.name}: keep an eye on saturated & trans fat, and build in fibre — especially soluble fibre.</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-4">
            {[
              { label: 'Avg saturated fat', v: `${md.avg('satFat').toFixed(1)} g`, sub: `limit ${member.targets.satFat} g/day`, bad: md.avg('satFat') > member.targets.satFat },
              { label: 'Avg trans fat', v: `${md.avg('transFat').toFixed(1)} g`, sub: 'as low as possible · partial data', bad: md.avg('transFat') > member.targets.transFat },
              { label: 'Avg dietary fibre', v: `${md.avg('fiber').toFixed(1)} g`, sub: `goal ${member.targets.fiber} g/day`, bad: md.avg('fiber') < member.targets.fiber * 0.8 },
              { label: 'Fish meals this week', v: String(fishThisWeek), sub: 'AHA suggests ~2 servings of fish a week', bad: fishThisWeek < 2 },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-cream p-4">
                <p className="eyebrow">{s.label}</p>
                <p className={cx('font-display text-3xl', s.bad ? 'text-tomato' : 'text-olive')}>{s.v}</p>
                <p className="text-[11px] text-muted">{s.sub}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div>
              <h3 className="mb-2 flex items-center gap-2 text-lg font-semibold"><Leaf size={16} className="text-olive" /> Soluble-fibre foods in your kitchen</h3>
              {solubleInStock.length ? (
                <div className="flex flex-wrap gap-2">
                  {solubleInStock.map((i) => <Badge key={i.id} tone="olive"><FoodThumb foodId={i.foodId} size={16} plate={false} kind="raw" /> {i.name}</Badge>)}
                </div>
              ) : (
                <p className="text-sm text-muted">None in stock right now.</p>
              )}
              <p className="mt-2 text-xs text-muted">Good sources include {FOODS.filter((f) => f.tags?.includes('soluble-fiber')).slice(0, 8).map((f) => f.name.toLowerCase()).join(', ')}.</p>
              <h3 className="mb-2 mt-5 flex items-center gap-2 text-lg font-semibold"><Fish size={16} className="text-tomato" /> Helpful foods to rotate in</h3>
              <p className="text-sm text-ink/80">Fish (salmon, cod), vegetables, fruit, legumes (lentils, chickpeas, edamame, tofu), unsalted nuts and whole grains (oats, barley, brown rice).</p>
            </div>
            <div>
              <h3 className="mb-2 text-lg font-semibold">Healthier swaps</h3>
              <table className="w-full text-sm">
                <tbody>
                  {SWAPS.map(([a, b, why]) => (
                    <tr key={a} className="border-t border-beige/70 align-top">
                      <td className="py-2 pr-2 text-muted">{a}</td>
                      <td className="py-2">
                        <span className="font-medium text-olive-deep">{b}</span>
                        <p className="text-[11px] text-muted">{why}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Blood pressure */}
      {(hasBP || md.bp.length > 0) && (
        <section className="mt-8 rounded-[26px] border border-olive/25 bg-paper p-6">
          <div className="mb-5 flex items-center gap-3">
            <HeartPulse className="text-olive" />
            <div>
              <h2 className="text-2xl font-semibold">Blood pressure log</h2>
              <p className="text-sm text-muted">Manual readings for {member.name}. 6AMBOX only records them — it does not interpret readings or change sodium targets.</p>
            </div>
          </div>
          <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); addBp() }}>
              <div className="grid grid-cols-3 gap-2">
                <Field label="Systolic"><input className="input" inputMode="numeric" value={bp.sys} onChange={(e) => setBp({ ...bp, sys: e.target.value })} placeholder="mmHg" /></Field>
                <Field label="Diastolic"><input className="input" inputMode="numeric" value={bp.dia} onChange={(e) => setBp({ ...bp, dia: e.target.value })} placeholder="mmHg" /></Field>
                <Field label="Pulse"><input className="input" inputMode="numeric" value={bp.pulse} onChange={(e) => setBp({ ...bp, pulse: e.target.value })} placeholder="bpm" /></Field>
              </div>
              <Field label="Note"><input className="input" value={bp.note} onChange={(e) => setBp({ ...bp, note: e.target.value })} placeholder="e.g. after standing up, felt dizzy" /></Field>
              {bpErr && <p className="text-xs text-tomato">{bpErr}</p>}
              <Button type="submit" variant="olive" icon={<Plus size={14} />}>Save reading</Button>
              <p className="text-[11px] leading-snug text-muted">
                With low blood pressure, many people are advised to drink enough fluids and eat regular, balanced meals. 6AMBOX does not recommend high-sodium eating — any change to salt intake should come from their doctor. Seek medical help for fainting or severe symptoms.
              </p>
            </form>
            <div>
              {md.bp.length === 0 ? (
                <EmptyState title="No readings yet" body="Add the first reading to see a trend." />
              ) : (
                <>
                  <div className="h-52">
                    <ResponsiveContainer>
                      <LineChart data={md.bp.slice(-20).map((b) => ({ ...b, label: new Date(b.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) }))} margin={{ left: -14, right: 8, top: 6 }}>
                        <CartesianGrid stroke="#E2D3BA" strokeDasharray="3 3" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#7C7166' }} />
                        <YAxis domain={[40, 'auto']} tick={{ fontSize: 11, fill: '#7C7166' }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="systolic" stroke="#B93A26" strokeWidth={2} dot={{ r: 3 }} />
                        <Line type="monotone" dataKey="diastolic" stroke="#6E7A3C" strokeWidth={2} dot={{ r: 3 }} />
                        <Line type="monotone" dataKey="pulse" stroke="#C9952E" strokeWidth={1.5} strokeDasharray="4 3" dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="scroll-thin mt-3 max-h-40 divide-y divide-beige/70 overflow-y-auto text-sm">
                    {[...md.bp].reverse().map((b) => (
                      <li key={b.id} className="flex items-center gap-3 py-1.5">
                        <span className="w-28 font-mono text-xs text-muted">{new Date(b.at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                        <span className="font-mono">{b.systolic}/{b.diastolic}</span>
                        {b.pulse && <span className="font-mono text-xs text-muted">♥ {b.pulse}</span>}
                        <span className="flex-1 truncate text-xs text-muted">{b.note}</span>
                        <IconButton label="Delete reading" onClick={() => store.deleteBP(b.id)}><Trash2 size={13} /></IconButton>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </section>
      )}
      {!hasBP && md.bp.length === 0 && (
        <button className="mt-6 text-sm text-muted underline" onClick={() => { setEditing(member); setFormOpen(true) }}>
          Track blood pressure for {member.name}? Add “low blood pressure” to their profile.
        </button>
      )}

      <Modal open={logOpen} onClose={() => setLogOpen(false)} title={`Log a meal for ${member.name}`} size="sm" footer={<><Button variant="ghost" onClick={() => setLogOpen(false)}>Cancel</Button><Button variant="primary" disabled={!logRecipe} onClick={saveLog}>Log meal</Button></>}>
        <div className="space-y-3">
          <Field label="Recipe">
            <select className="input" value={logRecipe} onChange={(e) => setLogRecipe(e.target.value)}>
              {data.recipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
          <Field label="Meal">
            <select className="input" value={logSlot} onChange={(e) => setLogSlot(e.target.value as MealSlot)}>
              {['breakfast', 'lunch', 'dinner', 'snack'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <div className="flex items-center justify-between">
            <span className="label mb-0">Servings eaten</span>
            <Stepper value={logServ} step={0.5} min={0.5} max={6} onChange={setLogServ} />
          </div>
          {logRecipe && (() => {
            const r = data.recipes.find((x) => x.id === logRecipe)
            if (!r) return null
            const { nutrients } = intakeFromRecipe(r, logServ)
            return <p className="rounded-lg bg-cream p-2 font-mono text-xs">≈ {Math.round(nutrients.kcal)} kcal · sat. fat {nutrients.satFat.toFixed(1)} g · fiber {nutrients.fiber.toFixed(1)} g · sodium {Math.round(nutrients.sodium)} mg</p>
          })()}
        </div>
      </Modal>
      <MemberForm open={formOpen} member={editing} onClose={() => setFormOpen(false)} onSave={(m) => { store.saveMember(m); setActive(m.id); setFormOpen(false); toast({ tone: 'success', title: 'Profile saved' }) }} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} title={`Remove ${del?.name}?`} message="Their profile, meal logs, blood pressure readings and hydration records will be deleted." onConfirm={() => del && store.deleteMember(del.id)} />
    </div>
  )
}
