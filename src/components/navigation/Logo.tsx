export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 48 40" className="h-9 w-10" aria-hidden>
        <rect x="1" y="3" width="46" height="34" rx="7" fill="#2A2622" />
        <rect x="5" y="7" width="18" height="26" rx="3.5" fill="#F4ECDF" />
        <rect x="26" y="7" width="17" height="12" rx="3.5" fill="#B93A26" />
        <rect x="26" y="21.5" width="17" height="11.5" rx="3.5" fill="#6E7A3C" />
        <circle cx="14" cy="20" r="4" fill="#B93A26" />
      </svg>
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-[22px] font-black tracking-tight text-charcoal">
            6AM<span className="text-tomato">BOX</span>
          </div>
          <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.22em] text-muted">Everyday food studio</div>
        </div>
      )}
    </div>
  )
}
