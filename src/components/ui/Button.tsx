import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cx } from '@/utils/format'

type Variant = 'primary' | 'secondary' | 'ghost' | 'olive' | 'danger' | 'ink'
const styles: Record<Variant, string> = {
  primary: 'bg-tomato text-paper hover:bg-tomato-deep shadow-[0_6px_16px_-8px_rgba(185,58,38,.8)]',
  secondary: 'bg-paper text-charcoal border border-beige hover:border-sand hover:bg-linen',
  ghost: 'text-ink hover:bg-linen',
  olive: 'bg-olive text-paper hover:bg-olive-deep',
  danger: 'bg-paper text-tomato border border-tomato/30 hover:bg-tomato-soft',
  ink: 'bg-charcoal text-paper hover:bg-ink',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', icon, loading, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cx(
        'inline-flex select-none items-center justify-center gap-1.5 rounded-full font-medium transition active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-12 px-6 text-base',
        styles[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" /> : icon}
      {children}
    </button>
  )
})

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} className={cx('inline-flex h-8 w-8 items-center justify-center rounded-full text-ink transition hover:bg-linen active:scale-95 disabled:opacity-40', className)} {...rest}>
      {children}
    </button>
  )
}
