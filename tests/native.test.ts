import { beforeEach, expect, it, vi } from 'vitest'
import { native } from '../src/native'
import { allTabs } from '../src/model'
import type { Page } from '../src/model'
const site = 'https://example.test/'
const tab = (id: number, url = site) => ({ id, url, active: false, groupId: -1, pinned: false })
const root = 'chrome-extension://abcdef/'
function chromeMock() {
  return {
    runtime: { getURL: (path: string) => root + path },
    storage: {
      local: { get: async () => ({}), set: vi.fn() },
      session: { get: async () => ({ links: { 'space-0': 500, 'space-1': 2 } }), set: vi.fn() },
    },
    windows: {
      getAll: vi.fn(async () => [
        {
          id: 2,
          focused: true,
          tabs: [
            tab(1),
            tab(2, root + 'index.html'),
            tab(3, 'chrome://settings'),
            { ...tab(4), pendingUrl: site + 'work', groupId: 42 },
          ],
        },
        { id: 3, incognito: true, tabs: [tab(5)] },
      ]),
      create: vi.fn(async () => ({ id: 4 })),
      get: async () => ({ state: 'minimized' }),
      update: vi.fn(),
    },
    tabs: {
      update: vi.fn(),
      query: vi.fn(async () => [tab(7), tab(8), tab(9)]),
      group: vi.fn(async () => 77),
      remove: vi.fn(),
    },
    tabGroups: {
      query: async () => [{ id: 42, title: 'Team', color: 'red', collapsed: false }],
      update: vi.fn(),
    },
  }
}
let api: ReturnType<typeof chromeMock>
beforeEach(() => {
  api = chromeMock()
  vi.stubGlobal('chrome', api)
})
it('omits incognito and privileged pages, collects pending URLs and cleans stale links', async () => {
  const s = await native.load()
  expect(s.windows).toHaveLength(1)
  expect(s.skipped).toBe(1)
  expect(s.links).toEqual({ 'space-1': 2 })
  expect(allTabs(s).map((t) => t.url)).toEqual([site, site + 'work'])
  expect(allTabs(s)[1].group?.title).toBe('Team')
})
it('makes one window with ordered URLs and reapplies metadata to the correct tab IDs', async () => {
  const base: Page = { title: 'Home', url: site, pinned: false, muted: false, active: false }
  const group = { key: 'x', color: 'blue', title: 'Work', collapsed: true }
  const r = await native.create({
    focused: true,
    tabs: [
      { ...base, pinned: true, active: true },
      { ...base, url: site + '2', group, muted: true },
      { ...base, url: site + '3', group },
    ],
  })
  expect(r).toEqual({ id: 4, warnings: 0 })
  expect(api.windows.create).toHaveBeenCalledWith({
    url: [site, site + '2', site + '3'],
    focused: true,
    type: 'normal',
  })
  expect(api.tabs.update).toHaveBeenCalledWith(7, { pinned: true, muted: false })
  expect(api.tabs.update).toHaveBeenCalledWith(8, { pinned: false, muted: true })
  expect(api.tabs.update).toHaveBeenCalledWith(7, { active: true })
  expect(api.tabs.group).toHaveBeenCalledWith({ tabIds: [8, 9], createProperties: { windowId: 4 } })
  expect(api.tabGroups.update).toHaveBeenCalledWith(77, {
    color: 'blue',
    title: 'Work',
    collapsed: true,
  })
})
it('restores minimized windows before focusing a tab', async () => {
  await native.focus(2, 4)
  expect(api.windows.update).toHaveBeenNthCalledWith(1, 2, { state: 'normal' })
  expect(api.tabs.update).toHaveBeenCalledWith(4, { active: true })
  expect(api.windows.update).toHaveBeenNthCalledWith(2, 2, { focused: true })
})
it('re-reads immediately before closing and refuses changed duplicates', async () => {
  const t = allTabs(await native.load())[0]
  await expect(native.close([t], true)).rejects.toThrow('unique')
  expect(api.tabs.remove).not.toHaveBeenCalled()
})
it('saves window bounds and restores them on the new window', async () => {
  const placement = { left: 300, top: 60, width: 1280, height: 800 }
  const windows = await api.windows.getAll()
  Object.assign(windows[0], placement, { state: 'normal' })
  api.windows.getAll.mockResolvedValueOnce(windows)
  const [win] = (await native.load()).windows
  expect(win.placement).toEqual(placement)
  api.tabs.query.mockResolvedValueOnce([tab(11)])
  await native.create({ tabs: win.tabs.slice(0, 1), placement: win.placement, focused: true })
  expect(api.windows.update).toHaveBeenCalledWith(4, placement)
})
it('keeps restored tabs when the system rejects a saved layout', async () => {
  const page = allTabs(await native.load())[0]
  api.tabs.query.mockResolvedValueOnce([tab(7)])
  api.windows.update.mockRejectedValueOnce(Error('Screen unavailable'))
  const result = await native.create({ tabs: [page], focused: true, placement: { state: 'maximized' } })
  expect(result).toEqual({ id: 4, warnings: 1 })
  expect(api.tabs.remove).not.toHaveBeenCalled()
})
