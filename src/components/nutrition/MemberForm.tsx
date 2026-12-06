import { useEffect, useState } from 'react'
import type { FamilyMember, HealthConsideration, NutrientTargets } from '@/types'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/bits'
import { FDA_DV, HEART_TARGETS, NUTRIENT_META, TARGET_KEYS } from '@/utils/nutrition'
import { uid } from '@/utils/id'
import { cx } from '@/utils/format'

const COLORS = ['#B93A26', '#6E7A3C', '#C9952E', '#5B3A24', '#3E5C58', '#B7683A', '#7D3F6E']

export function MemberForm({ open, onClose, onSave, member }: { open: boolean; onClose: () => void; onSave: (m: FamilyMember) => void; member?: FamilyMember | null }) {
  const [m, setM] = useState<FamilyMember>(() => ({ id: uid('m_'), name: '', color: COLORS[0], considerations: [], targets: { ...FDA_DV }, targetPreset: 'fda-dv' }))
  const [err, setErr] = useState<string>()
  useEffect(() => {
    if (open) {
      setM(member ? structuredClone(member) : { id: uid('m_'), name: '', color: COLORS[Math.floor(Math.random() * COLORS.length)], considerations: [], targets: { ...FDA_DV }, targetPreset: 'fda-dv' })
      setErr(undefined)
    }
  }, [open, member])

  const toggle = (c: HealthConsideration) => setM({ ...m, considerations: m.considerations.includes(c) ? m.considerations.filter((x) => x !== c) : [...m.considerations, c] })
  const preset = (p: FamilyMember['targetPreset']) => {
    if (p === 'fda-dv') setM({ ...m, targetPreset: p, targets: { ...FDA_DV, waterMl: m.targets.waterMl } })
    else if (p === 'heart') setM({ ...m, targetPreset: p, targets: { ...HEART_TARGETS(m.targets.kcal), waterMl: m.targets.waterMl } })
    else setM({ ...m, targetPreset: p })
  }
  const setT = (k: keyof NutrientTargets, v: number) => setM({ ...m, targetPreset: 'custom', targets: { ...m.targets, [k]: v } })

  const save = () => {
    if (!m.name.trim()) return setErr('Name is required.')
    if (Object.values(m.targets).some((v) => !(v >= 0))) return setErr('Targets must be zero or positive numbers.')
    onSave({ ...m, name: m.name.trim() })
  }

  return (
    <Modal open={open} onClose={onClose} title={member ? `Edit ${member.name}` : 'Add a family member'} eyebrow="Nutrition Center" size="lg" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={save}>Save profile</Button></>}>
      {err && <p className="mb-3 rounded-lg bg-tomato-soft p-2 text-sm text-tomato-deep">{err}</p>}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3">
          <Field label="Name"><input className="input" autoFocus value={m.name} onChange={(e) => setM({ ...m, name: e.target.value.slice(0, 30) })} /></Field>
          <Field label="Age (optional)"><input type="number" min={0} max={120} className="input" value={m.age ?? ''} onChange={(e) => setM({ ...m, age: Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber })} /></Field>
          <div>
            <span className="label">Colour</span>
            <div className="flex gap-2">
              {COLORS.map((c) => <button key={c} type="button" aria-label={`Colour ${c}`} onClick={() => setM({ ...m, color: c })} className={cx('h-7 w-7 rounded-full ring-offset-2', m.color === c && 'ring-2 ring-charcoal')} style={{ background: c }} />)}
            </div>
          </div>
          <div>
            <span className="label">Dietary considerations</span>
            <label className="mb-1 flex items-center gap-2 text-sm"><input type="checkbox" className="accent-tomato" checked={m.considerations.includes('high-cholesterol')} onChange={() => toggle('high-cholesterol')} /> High cholesterol</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-tomato" checked={m.considerations.includes('low-blood-pressure')} onChange={() => toggle('low-blood-pressure')} /> Low blood pressure</label>
          </div>
          <Field label="Other notes (allergies, clinician advice…)"><textarea className="input min-h-[70px]" value={m.otherNotes ?? ''} onChange={(e) => setM({ ...m, otherNotes: e.target.value })} /></Field>
        </div>
        <div>
          <span className="label">Daily targets</span>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {([['fda-dv', 'FDA Daily Values'], ['heart', 'Heart-conscious'], ['custom', 'Custom']] as const).map(([v, l]) => (
              <button key={v} type="button" onClick={() => preset(v)} className={cx('chip', m.targetPreset === v ? 'border-charcoal bg-charcoal text-paper' : 'border-beige bg-paper')}>{l}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TARGET_KEYS.map((k) => (
              <Field key={k} label={`${NUTRIENT_META[k].label} (${NUTRIENT_META[k].unit})${NUTRIENT_META[k].kind === 'limit' ? ' · max' : NUTRIENT_META[k].kind === 'goal' ? ' · min' : ''}`}>
                <input type="number" min={0} step="any" className="input" value={m.targets[k as keyof NutrientTargets]} onChange={(e) => setT(k as keyof NutrientTargets, e.target.valueAsNumber)} />
              </Field>
            ))}
            <Field label="Water (ml)"><input type="number" min={0} step={100} className="input" value={m.targets.waterMl} onChange={(e) => setT('waterMl', e.target.valueAsNumber)} /></Field>
          </div>
          <p className="mt-2 text-[11px] leading-snug text-muted">
            “Heart-conscious” follows American Heart Association guidance for lowering LDL: saturated fat ≈ 6% of calories, minimal trans fat, more fibre. Needs differ between people, so confirm targets with a doctor or dietitian.
          </p>
        </div>
      </div>
    </Modal>
  )
}
