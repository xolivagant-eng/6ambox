import { LocalStorageAdapter } from './localStorage'
import type { StorageAdapter } from './types'

export type { StorageAdapter }

/**
 * The first release always runs offline on localStorage — no credentials needed.
 * To switch on cloud sync, return `new SupabaseAdapter()` here when `supabaseConfigured`
 * is true and the user is signed in (see ./supabase.ts).
 */
export const createStorage = (): StorageAdapter => new LocalStorageAdapter()
