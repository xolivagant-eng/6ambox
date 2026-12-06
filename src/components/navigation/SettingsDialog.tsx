import { Download, Upload, RotateCcw, Trash2, Database } from 'lucide-react'
import { useRef, useState } from 'react'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/bits'
import { useStore } from '@/store/AppStore'
import { useToast } from '@/components/ui/Toast'
import { supabaseConfigured } from '@/lib/storage/supabase'

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStore()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirm, setConfirm] = useState<'reset' | 'clear' | null>(null)
  const size = new Blob([JSON.stringify(store.data)]).size

  const exportData = () => {
    const blob = new Blob([JSON.stringify(store.data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `6ambox-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    toast({ tone: 'success', title: 'Backup downloaded' })
  }

  return (
    <>
      <Modal open={open} onClose={onClose} title="Kitchen data & backup" eyebrow="Settings · 設定" size="md">
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Kitchen name">
              <input className="input" value={store.data.settings.householdName} onChange={(e) => store.update((d) => ({ ...d, settings: { ...d.settings, householdName: e.target.value.slice(0, 40) } }))} />
            </Field>
            <Field label="Currency">
              <select className="input" value={store.data.settings.currency} onChange={(e) => store.update((d) => ({ ...d, settings: { ...d.settings, currency: e.target.value } }))}>
                {['USD', 'EUR', 'GBP', 'JPY', 'IDR', 'SGD', 'MYR', 'AUD', 'CAD', 'THB', 'PHP', 'KRW'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="rounded-2xl border border-beige bg-cream/60 p-4 text-sm">
            <p className="flex items-center gap-2 font-medium"><Database size={16} /> Stored in: {store.storageName}</p>
            <p className="mt-1 text-xs text-muted">
              {(size / 1024).toFixed(0)} KB used. Everything stays on this device. Cloud sync via Supabase is prepared ({supabaseConfigured ? 'credentials detected' : 'not configured'}) — see README.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button icon={<Download size={15} />} onClick={exportData}>Export backup</Button>
            <Button icon={<Upload size={15} />} onClick={() => fileRef.current?.click()}>Import backup</Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (!f) return
                try {
                  store.importData(await f.text())
                  toast({ tone: 'success', title: 'Backup restored' })
                } catch (err) {
                  toast({ tone: 'error', title: 'Import failed', body: (err as Error).message })
                }
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2 border-t border-beige pt-4">
            <Button variant="ghost" icon={<RotateCcw size={15} />} onClick={() => setConfirm('reset')}>Restore sample kitchen</Button>
            <Button variant="danger" icon={<Trash2 size={15} />} onClick={() => setConfirm('clear')}>Start empty</Button>
          </div>
        </div>
      </Modal>
      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'reset' ? 'Restore the sample kitchen?' : 'Start with an empty kitchen?'}
        message={confirm === 'reset' ? 'Your current data will be replaced by the 6AMBOX sample data. Export a backup first if you want to keep it.' : 'Inventory, purchases, plans, logs and archive will be cleared. The recipe library stays.'}
        confirmLabel={confirm === 'reset' ? 'Restore sample' : 'Clear everything'}
        onConfirm={() => {
          if (confirm === 'reset') store.resetToSample()
          else store.clearAll()
          toast({ tone: 'success', title: confirm === 'reset' ? 'Sample kitchen restored' : 'Kitchen cleared' })
        }}
      />
    </>
  )
}
