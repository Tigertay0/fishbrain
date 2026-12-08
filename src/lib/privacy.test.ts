import { describe, expect, it, vi } from 'vitest'
import { db, DEFAULT_SETTINGS } from './db'
import { getSettings, updateSettings, wipeAll } from './settings'
import { forecastUrl } from './weather'

describe('what leaves the device, and what stays on it', () => {
  it('sends weather lookups only a position rounded to 0.1 degree', () => {
    const url = new URL(forecastUrl(39.7392358, -104.990251))
    expect(url.searchParams.get('latitude')).toBe('39.7')
    expect(url.searchParams.get('longitude')).toBe('-105.0')
  })

  it('keeps the exact GPS fix out of the stored settings row', async () => {
    await updateSettings({ lastFix: { lat: 39.7392358, lon: -104.990251, at: 1 }, usgsApiKey: 'k' })
    expect((await getSettings()).lastFix).toBeDefined() // still usable in memory
    const row = await db.settings.get('app')
    expect(row?.value.usgsApiKey).toBe('k')
    expect(row?.value.lastFix).toBeUndefined()
    expect(JSON.stringify(row)).not.toContain('39.7392358')
  })

  it('scrubs an exact fix that an older version already stored', async () => {
    await db.settings.put({ key: 'app', value: { ...DEFAULT_SETTINGS, lastFix: { lat: 39.7392358, lon: -104.990251, at: 1 } } })
    vi.resetModules() // a fresh copy of the module reads the stored row, as the app does at launch
    const fresh = await import('./settings')
    await fresh.getSettings()
    expect(JSON.stringify(await db.settings.get('app'))).not.toContain('39.7392358')
  })

  it('removes the settings row on a full wipe and falls back to defaults', async () => {
    await updateSettings({ usgsApiKey: 'k', lastView: { lat: 39.74, lon: -104.99, zoom: 12 } })
    await wipeAll()
    expect(await db.settings.count()).toBe(0)
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
  })
})
