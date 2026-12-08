import { useCallback, useMemo, useState } from 'react'
import type { BentoConfig, BentoPlacement, PlacementArrange } from '@/types'
import { getBox, getLayout, isOverlay, type Compartment } from '@/data/boxes'
import { getFood } from '@/data/foods'
import { uid } from '@/utils/id'

/** Picks the best compartment for a food: the selected well, else a matching well with the most free room. */
export function autoPlace(foodId: string, comps: Compartment[], placements: BentoPlacement[], active?: string | null): string {
  const food = getFood(foodId)
  if (!food) return comps[0].id
  if (active && comps.some((c) => c.id === active)) return active
  const used = (cid: string) => placements.filter((p) => p.compartmentId === cid && !isOverlay(getFood(p.foodId)?.group ?? 'carb')).reduce((s, p) => s + p.grams, 0)
  if (isOverlay(food.group)) {
    // Sauces go on the protein, crunchy toppings on rice/carbs (or protein if no carb)
    const prefer = food.group === 'sauce' ? ['protein', 'carb', 'vegetable'] : ['carb', 'protein', 'vegetable']
    for (const g of prefer) {
      const c = comps.find((c) => c.accepts.includes(g as never) && placements.some((p) => p.compartmentId === c.id && getFood(p.foodId)?.group === g))
      if (c) return c.id
    }
    return comps.find((c) => placements.some((p) => p.compartmentId === c.id))?.id ?? comps[0].id
  }
  const matches = comps.filter((c) => c.accepts.includes(food.group))
  const pool = matches.length ? matches : comps
  // Prefer wells whose primary group is this food's group, then the one with the most free room.
  const score = (c: Compartment) => (c.capacity - used(c.id)) / c.capacity + (c.accepts[0] === food.group ? 0.6 : 0)
  return [...pool].sort((a, b) => score(b) - score(a))[0].id
}

export function useBentoBuilder(initial?: BentoConfig) {
  const [boxId, setBoxId] = useState(initial?.boxId ?? 'everyday')
  const [layoutId, setLayoutId] = useState(initial?.layoutId ?? getBox(initial?.boxId ?? 'everyday').layouts[0].id)
  const [labels, setLabels] = useState<Record<string, string>>(initial?.compartmentLabels ?? {})
  const [placements, setPlacements] = useState<BentoPlacement[]>(initial?.placements ?? [])
  const [active, setActive] = useState<string | null>(null)

  const box = getBox(boxId)
  const layout = getLayout(boxId, layoutId)
  const comps = layout.compartments

  const add = useCallback(
    (foodId: string, compartmentId?: string) => {
      const food = getFood(foodId)
      if (!food) return
      setPlacements((ps) => [...ps, { uid: uid('b'), foodId, grams: food.portion, compartmentId: compartmentId ?? autoPlace(foodId, comps, ps, active) }])
    },
    [comps, active],
  )
  const remove = useCallback((u: string) => setPlacements((ps) => ps.filter((p) => p.uid !== u)), [])
  const removeFood = useCallback((foodId: string) => setPlacements((ps) => ps.filter((p) => p.foodId !== foodId)), [])
  const setGrams = useCallback((u: string, grams: number) => setPlacements((ps) => ps.map((p) => (p.uid === u ? { ...p, grams: Math.max(1, grams) } : p))), [])
  const arrange = useCallback(
    (u: string, patch: PlacementArrange | null) =>
      setPlacements((ps) => ps.map((p) => (p.uid === u ? { ...p, arrange: patch === null ? undefined : { ...p.arrange, ...patch } } : p))),
    [],
  )
  const move = useCallback((u: string, compartmentId: string) => setPlacements((ps) => ps.map((p) => (p.uid === u ? { ...p, compartmentId } : p))), [])
  const swap = useCallback((u: string, foodId: string) => {
    const f = getFood(foodId)
    if (!f) return
    setPlacements((ps) =>
      ps.map((p) => {
        if (p.uid !== u) return p
        const old = getFood(p.foodId)
        // keep the same relative portion size
        const ratio = old ? p.grams / old.portion : 1
        return { ...p, foodId, grams: Math.round((f.portion * ratio) / f.step) * f.step || f.portion }
      }),
    )
  }, [])

  const changeLayout = useCallback((nextBoxId: string, nextLayoutId?: string) => {
    const nb = getBox(nextBoxId)
    const nl = getLayout(nextBoxId, nextLayoutId)
    setBoxId(nb.id)
    setLayoutId(nl.id)
    setActive(null)
    setLabels({})
    // Re-flow existing food into the new compartments; solids first so sauces can follow them.
    setPlacements((ps) => {
      const ordered = [...ps].sort((a, b) => Number(isOverlay(getFood(a.foodId)?.group ?? 'carb')) - Number(isOverlay(getFood(b.foodId)?.group ?? 'carb')))
      const out: BentoPlacement[] = []
      for (const p of ordered) {
        const keep = nl.compartments.some((c) => c.id === p.compartmentId) && nextBoxId === boxId
        out.push({ ...p, compartmentId: keep ? p.compartmentId : autoPlace(p.foodId, nl.compartments, out, null) })
      }
      return out
    })
  }, [boxId])

  const reset = useCallback(() => {
    setPlacements([])
    setActive(null)
    setLabels({})
  }, [])

  const load = useCallback((cfg: BentoConfig) => {
    setBoxId(cfg.boxId)
    setLayoutId(cfg.layoutId ?? getBox(cfg.boxId).layouts[0].id)
    setLabels(cfg.compartmentLabels ?? {})
    setPlacements(cfg.placements.map((p) => ({ ...p })))
    setActive(null)
  }, [])

  const config: BentoConfig = useMemo(() => ({ boxId, layoutId, compartmentLabels: labels, placements }), [boxId, layoutId, labels, placements])

  return { box, layout, comps, placements, active, setActive, labels, setLabels, add, remove, removeFood, setGrams, move, swap, arrange, changeLayout, reset, load, config }
}
