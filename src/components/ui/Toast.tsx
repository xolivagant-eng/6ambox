import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

type Tone = 'success' | 'error' | 'info'
interface ToastItem { id: number; tone: Tone; title: string; body?: string; action?: { label: string; onClick: () => void } }

const Ctx = createContext<(t: Omit<ToastItem, 'id'>) => void>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const push = useCallback((t: Omit<ToastItem, 'id'>) => {
    const id = Date.now() + Math.random()
    setItems((s) => [...s.slice(-3), { ...t, id }])
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), t.tone === 'error' ? 7000 : 4200)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-20 right-4 z-[60] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2 lg:bottom-6">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }}
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-beige bg-paper p-3.5 shadow-[var(--shadow-lift)]"
              role="status"
            >
              <span className={t.tone === 'success' ? 'text-olive' : t.tone === 'error' ? 'text-tomato' : 'text-mustard'}>
                {t.tone === 'success' ? <CheckCircle2 size={20} /> : t.tone === 'error' ? <AlertTriangle size={20} /> : <Info size={20} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{t.title}</p>
                {t.body && <p className="mt-0.5 text-xs text-muted">{t.body}</p>}
                {t.action && (
                  <button
                    className="mt-1.5 text-xs font-semibold text-tomato underline-offset-2 hover:underline"
                    onClick={() => {
                      t.action!.onClick()
                      setItems((s) => s.filter((x) => x.id !== t.id))
                    }}
                  >
                    {t.action.label}
                  </button>
                )}
              </div>
              <button onClick={() => setItems((s) => s.filter((x) => x.id !== t.id))} className="text-muted hover:text-charcoal" aria-label="Dismiss">
                <X size={16} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
