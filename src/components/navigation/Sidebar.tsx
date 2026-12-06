import { AnimatePresence, motion } from 'framer-motion'
import { Menu, X, Settings2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ROUTES, type RouteId } from '@/hooks/useRoute'
import { useStore } from '@/store/AppStore'
import { expiringSoon } from '@/utils/matching'
import { cx } from '@/utils/format'
import { Logo } from './Logo'

function NavList({ active, onNavigate, badges }: { active: RouteId; onNavigate?: () => void; badges: Partial<Record<RouteId, number>> }) {
  return (
    <ul className="space-y-0.5">
      {ROUTES.map((r) => {
        const on = active === r.id
        return (
          <li key={r.id}>
            <a
              href={`#${r.path}`}
              onClick={onNavigate}
              aria-current={on ? 'page' : undefined}
              className={cx('group relative flex items-center gap-3 rounded-xl px-3 py-2 transition', on ? 'text-paper' : 'text-ink hover:bg-linen')}
            >
              {on && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl bg-charcoal" transition={{ type: 'spring', damping: 30, stiffness: 380 }} />}
              <span className={cx('relative z-10 w-6 font-mono text-[10px]', on ? 'text-tomato-soft' : 'text-muted')}>{r.n}</span>
              <span className="relative z-10 flex-1 text-[14px] font-medium">{r.label}</span>
              {badges[r.id] ? (
                <span className={cx('relative z-10 rounded-full px-1.5 font-mono text-[10px]', on ? 'bg-tomato text-paper' : 'bg-tomato-soft text-tomato-deep')}>{badges[r.id]}</span>
              ) : (
                <span className={cx('relative z-10 font-jp text-[11px] opacity-0 transition group-hover:opacity-100', on ? 'text-paper/60 opacity-100' : 'text-muted')}>{r.jp}</span>
              )}
            </a>
          </li>
        )
      })}
    </ul>
  )
}

export function Sidebar({ active, onOpenSettings }: { active: RouteId; onOpenSettings: () => void }) {
  const { data } = useStore()
  const [open, setOpen] = useState(false)
  const badges = useMemo(
    () => ({
      fridge: expiringSoon(data.inventory, 2).length || undefined,
      grocery: data.shopping.filter((s) => !s.purchased).length || undefined,
    }),
    [data.inventory, data.shopping],
  )
  const now = new Date()

  return (
    <>
      {/* Desktop rail */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-beige/80 bg-paper/70 px-4 py-6 lg:flex">
        <a href="#/" className="mb-8 px-2">
          <Logo />
        </a>
        <p className="eyebrow mb-2 px-3">Contents</p>
        <nav className="scroll-thin flex-1 overflow-y-auto" aria-label="Main">
          <NavList active={active} badges={badges} />
        </nav>
        <div className="mt-4 rounded-2xl border border-beige bg-cream/80 p-3">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted">{now.toLocaleDateString(undefined, { weekday: 'long' })}</p>
          <p className="font-display text-lg leading-tight">{now.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</p>
          <button onClick={onOpenSettings} className="mt-2 flex items-center gap-1.5 text-xs text-muted hover:text-charcoal">
            <Settings2 size={13} /> Kitchen data & backup
          </button>
        </div>
      </aside>

      {/* Mobile bar */}
      <div className="sticky top-0 z-40 flex items-center justify-between border-b border-beige bg-cream/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <a href="#/">
          <Logo />
        </a>
        <button onClick={() => setOpen(true)} className="rounded-full border border-beige bg-paper p-2" aria-label="Open menu">
          <Menu size={20} />
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-charcoal/40" onClick={() => setOpen(false)} />
            <motion.nav
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="absolute right-0 top-0 flex h-full w-[82%] max-w-sm flex-col bg-paper p-5"
              aria-label="Main"
            >
              <div className="mb-6 flex items-center justify-between">
                <Logo />
                <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-full p-2 hover:bg-linen">
                  <X size={20} />
                </button>
              </div>
              <NavList active={active} badges={badges} onNavigate={() => setOpen(false)} />
              <button
                onClick={() => {
                  setOpen(false)
                  onOpenSettings()
                }}
                className="mt-auto flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted hover:bg-linen"
              >
                <Settings2 size={15} /> Kitchen data & backup
              </button>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
