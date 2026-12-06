import { useCallback, useEffect, useState } from 'react'

export type RouteId = 'home' | 'bento' | 'breakfast' | 'fridge' | 'grocery' | 'cook' | 'planner' | 'nutrition' | 'archive'

export const ROUTES: { id: RouteId; path: string; n: string; label: string; jp: string }[] = [
  { id: 'home', path: '/', n: '01', label: 'Home', jp: '台所' },
  { id: 'bento', path: '/bento', n: '02', label: 'Bento Studio', jp: '弁当' },
  { id: 'breakfast', path: '/breakfast', n: '03', label: 'Breakfast Builder', jp: '朝食' },
  { id: 'fridge', path: '/fridge', n: '04', label: 'My Refrigerator', jp: '冷蔵庫' },
  { id: 'grocery', path: '/grocery', n: '05', label: 'Grocery Journal', jp: '買物' },
  { id: 'cook', path: '/cook', n: '06', label: 'What Can I Cook?', jp: '献立' },
  { id: 'planner', path: '/planner', n: '07', label: 'Weekly Planner', jp: '一週間' },
  { id: 'nutrition', path: '/nutrition', n: '08', label: 'Nutrition Center', jp: '栄養' },
  { id: 'archive', path: '/archive', n: '09', label: 'Food Archive', jp: '記録' },
]

function parse() {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [path, qs] = raw.split('?')
  const route = ROUTES.find((r) => r.path === path) ?? ROUTES[0]
  return { route: route.id, params: new URLSearchParams(qs ?? '') }
}

export function useRoute() {
  const [state, setState] = useState(parse)
  useEffect(() => {
    const on = () => {
      setState(parse())
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return state
}

export function useNavigate() {
  return useCallback((to: RouteId, params?: Record<string, string>) => {
    const r = ROUTES.find((x) => x.id === to)!
    const qs = params ? `?${new URLSearchParams(params).toString()}` : ''
    window.location.hash = `${r.path}${qs}`
  }, [])
}
