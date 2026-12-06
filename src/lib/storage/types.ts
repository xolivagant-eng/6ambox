import type { AppData } from '@/types'

/**
 * Persistence boundary. The UI only talks to a StorageAdapter, so swapping
 * localStorage for Supabase (or both, with offline sync) is a one-file change.
 */
export interface StorageAdapter {
  readonly name: string
  load(): Promise<AppData | null>
  save(data: AppData): Promise<void>
  clear(): Promise<void>
}
