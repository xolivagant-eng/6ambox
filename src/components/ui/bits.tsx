import { Star, Minus, Plus } from 'lucide-react'
import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cx } from '@/utils/format'

export function PageHeader({ number, jp, title, intro, actions }: { number: string; jp: string; title: ReactNode; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-col gap-5 border-b border-beige pb-6 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        <div className="mb-3 flex items-center gap-3">
          <span className="font-mono text-xs tracking-[0.2em] text-tomato">№ {number}</span>
          <span className="h-px w-10 bg-sand" />
          <span className="font-jp text-sm text-muted">{jp}</span>
        </div>
        <h1 className="text-4xl font-semibold leading-[1.02] md:text-6xl">{title}</h1>
        {intro && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink/80">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  )
}

export function Stars({ value, onChange, size = 16, label = 'Rating' }: { value: number; onChange?: (v: number) => void; size?: number; label?: string }) {
  if (!onChange)
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${label}: ${value} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} size={size} className={n <= value ? 'fill-mustard text-mustard' : 'text-sand'} />
        ))}
      </span>
    )
  return (
    <div className="inline-flex items-center gap-0.5" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={(e) => {
            e.stopPropagation()
            onChange(n === value ? 0 : n)
          }}
          className="cursor-pointer transition hover:scale-110"
        >
          <Star size={size} className={n <= value ? 'fill-mustard text-mustard' : 'text-sand'} />
        </button>
      ))}
    </div>
  )
}

export function Stepper({ value, onChange, step = 1, min = 0, max = 9999, format, size = 'md' }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; format?: (v: number) => string; size?: 'sm' | 'md' }) {
  const s = size === 'sm' ? 'h-6 w-6' : 'h-8 w-8'
  return (
    <div className="inline-flex items-center rounded-full border border-beige bg-paper">
      <button type="button" className={cx(s, 'flex items-center justify-center rounded-full text-ink hover:bg-linen disabled:opacity-30')} disabled={value <= min} onClick={() => onChange(Math.max(min, Math.round((value - step) * 100) / 100))} aria-label="Decrease">
        <Minus size={14} />
      </button>
      <span className={cx('text-center font-mono tabular-nums', size === 'sm' ? 'min-w-[2.4rem] text-[11px]' : 'min-w-[3.2rem] text-xs')}>{format ? format(value) : value}</span>
      <button type="button" className={cx(s, 'flex items-center justify-center rounded-full text-ink hover:bg-linen disabled:opacity-30')} disabled={value >= max} onClick={() => onChange(Math.min(max, Math.round((value + step) * 100) / 100))} aria-label="Increase">
        <Plus size={14} />
      </button>
    </div>
  )
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sand bg-paper/60 px-6 py-12 text-center">
      {icon && <div className="mb-3 text-sand">{icon}</div>}
      <p className="font-display text-xl font-medium">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <div className={cx('scroll-thin inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-beige bg-paper p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx('relative whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm transition', value === o.value ? 'text-paper' : 'text-ink hover:bg-linen')}
        >
          {value === o.value && <motion.span layoutId={`tab-${options.map((x) => x.value).join('')}`} className="absolute inset-0 rounded-full bg-charcoal" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
          <span className="relative z-10 flex items-center gap-1.5">
            {o.label}
            {o.count !== undefined && <span className={cx('rounded-full px-1.5 text-[10px] font-mono', value === o.value ? 'bg-paper/20' : 'bg-linen')}>{o.count}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

export function Meter({ value, max, tone = 'neutral', className }: { value: number; max: number; tone?: 'good' | 'warn' | 'over' | 'neutral'; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const color = tone === 'good' ? 'bg-olive' : tone === 'warn' ? 'bg-mustard' : tone === 'over' ? 'bg-tomato' : 'bg-charcoal/70'
  return (
    <div className={cx('h-2 overflow-hidden rounded-full bg-linen', className)}>
      <motion.div className={cx('h-full rounded-full', color)} initial={false} animate={{ width: `${pct}%` }} transition={{ type: 'spring', damping: 30, stiffness: 200 }} />
    </div>
  )
}

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-tomato">{error}</span> : hint ? <span className="mt-1 block text-[11px] text-muted">{hint}</span> : null}
    </label>
  )
}

export function Badge({ tone = 'neutral', children, className }: { tone?: 'neutral' | 'tomato' | 'olive' | 'mustard' | 'ink'; children: ReactNode; className?: string }) {
  const t = {
    neutral: 'border-beige bg-linen text-ink',
    tomato: 'border-tomato/25 bg-tomato-soft text-tomato-deep',
    olive: 'border-olive/25 bg-olive-soft text-olive-deep',
    mustard: 'border-mustard/30 bg-mustard-soft text-soy',
    ink: 'border-charcoal bg-charcoal text-paper',
  }[tone]
  return <span className={cx('chip', t, className)}>{children}</span>
}

export function SectionTitle({ children, jp, action }: { children: ReactNode; jp?: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="text-2xl font-semibold">
        {children}
        {jp && <span className="ml-2 align-middle font-jp text-sm font-normal text-muted">{jp}</span>}
      </h2>
      {action}
    </div>
  )
}
