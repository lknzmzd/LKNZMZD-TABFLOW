import { describe, it, expect } from 'vitest'
import { exportBackup, parseBackup, mergeBackup } from '../src/backup'
import { initial } from '../src/model'

const item = {
  url: 'https://example.test/ç?foo=2#id',
  title: 'Testing',
  pinned: false,
  muted: true,
  active: true,
  group: { key: 'g', title: 'Alpha', color: 'pink', collapsed: false },
}
function fixture() {
  const data = initial()
  data.workspaces[0].tabs = [item]
  data.workspaces[0].updated = 1
  data.sessions.push({
    name: 'Test',
    id: 's',
    created: 120,
    windows: [{ focused: true, placement: { state: 'maximized' }, tabs: [item] }],
  })
  return data
}
describe('Local backup files', () => {
  it('excludes runtime window references, open tabs and theme', () => {
    const example = {
      ...fixture(),
      windows: [{ url: 'https://unsaved.test/' }],
      links: { 'space-0': 87 },
    }
    const exported = exportBackup(example)
    expect(exported).not.toContain('unsaved.test')
    expect(exported).not.toContain('space-0')
    expect(exported).not.toContain('dark')
    expect(parseBackup(exported).sessions[0].windows[0].tabs).toEqual([item])
  })
  it('fills pristine starter workspaces without duplicating them and is idempotent', () => {
    const incoming = parseBackup(exportBackup(fixture()))
    const added = mergeBackup(initial(), incoming)
    expect(added.workspaces).toHaveLength(4)
    expect(added.workspaces[0].id).toBe('space-0')
    expect(added.workspaces[0].tabs).toEqual([item])
    expect(mergeBackup(added, incoming)).toMatchObject({ spacesAdded: 0, sessionsAdded: 0 })
  })
  it('keeps existing workspaces on naming collisions and gives imported data fresh IDs', () => {
    const existing = fixture()
    existing.workspaces[0].tabs[0] = { ...item, url: 'https://local.test/' }
    const data = parseBackup(exportBackup(fixture()))
    const merged = mergeBackup(existing, data)
    expect(existing.workspaces).toHaveLength(4)
    expect(merged.workspaces.at(-1)?.name).toBe('JARVIS (2)')
    expect(merged.workspaces.at(-1)?.id).not.toBe('space-0')
    expect(merged.workspaces[0].tabs[0].url).toBe('https://local.test/')
    expect(mergeBackup(merged, data).spacesAdded).toBe(0)
  })
  it('rejects executable URLs, invalid dates, unknown colors and malformed shapes', () => {
    for (const sub of ['javascript:alert(1)', 'file:///tmp/other', 'https://user:pw@example.com']) {
      expect(() => parseBackup(exportBackup(fixture()).replace(item.url, sub))).toThrow()
    }
    const json = exportBackup(fixture())
    expect(() => parseBackup(json.replace('"pink"', '"transparent"'))).toThrow()
    expect(() => parseBackup(json.replace('"created":120', '"created":-42'))).toThrow()
    for (const bad of ['{', '[]', 'null', json.replace('"version":1', '"version":2')])
      expect(() => parseBackup(bad)).toThrow()
  })
})

it('recognizes the same backup when browser storage reorders nested object keys', () => {
  const saved = fixture()
  saved.sessions[0].windows[0].placement = { left: 80, top: 40, width: 900, height: 600 }
  const reordered = JSON.parse(
    JSON.stringify(saved, (_, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
        : value,
    ),
  )
  const incoming = parseBackup(exportBackup(reordered))
  expect(mergeBackup(reordered, incoming)).toMatchObject({ spacesAdded: 0, sessionsAdded: 0 })
  incoming.workspaces[0].tabs[0].group!.collapsed = true
  incoming.sessions[0].windows[0].placement = { state: 'maximized' }
  expect(mergeBackup(reordered, incoming)).toMatchObject({ spacesAdded: 1, sessionsAdded: 1 })
})

it('preserves customized empty starters and imports their conflicting names only once', () => {
  const current = initial()
  current.workspaces[0].style = 'rose'
  const incoming = parseBackup(exportBackup(fixture()))
  const merged = mergeBackup(current, incoming)
  expect(merged.workspaces[0]).toEqual(current.workspaces[0])
  expect(merged.workspaces.at(-1)?.name).toBe('JARVIS (2)')
  expect(mergeBackup(merged, incoming).spacesAdded).toBe(0)
})

it('keeps an empty custom workspace from a backup even when a local project has its name', () => {
  const edited = initial()
  edited.workspaces[0].name = 'Work notes'
  const current = fixture()
  current.workspaces[0].name = 'Work notes'
  const incoming = parseBackup(exportBackup(edited))
  const merged = mergeBackup(current, incoming)
  expect(merged.workspaces.at(-1)?.name).toBe('Work notes (2)')
  expect(mergeBackup(merged, incoming).spacesAdded).toBe(0)
})
