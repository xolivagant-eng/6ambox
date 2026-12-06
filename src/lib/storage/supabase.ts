import type { AppData } from '@/types'
import type { StorageAdapter } from './types'

/**
 * Supabase adapter (future). Enabled when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.
 *
 * The initial version stores the whole kitchen as one JSON document per user in the
 * `kitchens` table (see supabase/schema.sql). The normalised tables in that schema are
 * ready for a later migration to row-level sync; images move to the `food-photos` bucket.
 */
export const supabaseConfigured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)

export class SupabaseAdapter implements StorageAdapter {
  readonly name = 'Supabase'
  private clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(import.meta.env.VITE_SUPABASE_URL as string, import.meta.env.VITE_SUPABASE_ANON_KEY as string),
  )

  private async userId() {
    const client = await this.clientPromise
    const { data } = await client.auth.getUser()
    if (!data.user) throw new Error('Sign in to sync your kitchen with Supabase.')
    return { client, id: data.user.id }
  }

  async load(): Promise<AppData | null> {
    const { client, id } = await this.userId()
    const { data, error } = await client.from('kitchens').select('data').eq('user_id', id).maybeSingle()
    if (error) throw error
    return (data?.data as AppData) ?? null
  }

  async save(payload: AppData): Promise<void> {
    const { client, id } = await this.userId()
    const { error } = await client.from('kitchens').upsert({ user_id: id, data: payload, updated_at: new Date().toISOString() })
    if (error) throw error
  }

  async clear(): Promise<void> {
    const { client, id } = await this.userId()
    await client.from('kitchens').delete().eq('user_id', id)
  }
}
