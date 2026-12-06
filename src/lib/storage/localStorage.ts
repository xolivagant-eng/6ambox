import type { AppData } from '@/types'
import type { StorageAdapter } from './types'

const KEY = '6ambox:data'

export class LocalStorageAdapter implements StorageAdapter {
  readonly name = 'This browser (localStorage)'

  async load(): Promise<AppData | null> {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    try {
      const data = JSON.parse(raw) as AppData
      if (!data || typeof data !== 'object' || !Array.isArray(data.inventory)) throw new Error('Malformed data')
      return data
    } catch (e) {
      // Keep a copy of the unreadable payload so nothing is silently lost.
      localStorage.setItem(`${KEY}:corrupt:${Date.now()}`, raw)
      throw new Error(`Saved kitchen data could not be read (${(e as Error).message}). A backup copy was kept.`)
    }
  }

  async save(data: AppData): Promise<void> {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch (e) {
      if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
        throw new Error('Browser storage is full. Remove some photos from the Archive or export a backup.')
      }
      throw e
    }
  }

  async clear(): Promise<void> {
    localStorage.removeItem(KEY)
  }
}
