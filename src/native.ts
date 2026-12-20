import { allTabs, eligible, initial, normalize, ref, verifyClose } from './model'
import type { Placement, Snapshot, Page, Port, LiveWindow, Library, Links, Tab } from './model'

function getPlacement(w: chrome.windows.Window): Placement | undefined {
  const { left, top, width, height, state } = w
  if (state === 'maximized') return { state }
  if (state === 'normal' && left != null && top != null && width && height)
    return { left, top, width, height }
}
async function readWindows() {
  const [all, groups] = await Promise.all([
    chrome.windows.getAll({ populate: true, windowTypes: ['normal'] }),
    chrome.tabGroups.query({}),
  ])
  const groupMap = new Map(groups.map((g) => [g.id, g]))
  const windows: LiveWindow[] = []
  let skipped = 0
  for (const w of all) {
    if (w.incognito || w.id == null) continue
    const tabs: Tab[] = []
    for (const t of w.tabs ?? []) {
      const url = t.pendingUrl || t.url || ''
      if (t.incognito || t.id == null || url.startsWith(chrome.runtime.getURL(''))) continue
      if (!eligible(url)) {
        skipped++
        continue
      }
      const group = groupMap.get(t.groupId)
      tabs.push({
        id: t.id,
        windowId: w.id,
        url,
        title: t.title || new URL(url).hostname,
        pinned: t.pinned,
        active: t.active,
        muted: !!t.mutedInfo?.muted,
        audible: !!t.audible,
        last: t.lastAccessed ?? 0,
        ...(group
          ? {
              group: {
                key: w.id + '-' + group.id,
                title: group.title || '',
                color: group.color,
                collapsed: group.collapsed,
              },
            }
          : {}),
      })
    }
    if (tabs.length) windows.push({ id: w.id, focused: w.focused, tabs, placement: getPlacement(w) })
  }
  return { windows: windows.sort((a, b) => a.id - b.id), skipped }
}

async function focus(windowId: number, tabId?: number) {
  const w = await chrome.windows.get(windowId)
  if (w.state === 'minimized') await chrome.windows.update(windowId, { state: 'normal' })
  if (tabId != null) await chrome.tabs.update(tabId, { active: true })
  await chrome.windows.update(windowId, { focused: true })
}
async function create({ tabs, placement }: Snapshot) {
  const pages = normalize(tabs)
  if (!pages.length || pages.some((t) => !eligible(t.url))) throw Error('Cannot open this window.')
  const win = await chrome.windows.create({
    url: pages.map((t) => t.url),
    focused: true,
    type: 'normal',
  })
  if (win?.id == null) throw Error('Window unavailable')
  const created = (await chrome.tabs.query({ windowId: win.id })).sort((a, b) => a.index - b.index)
  if (created.length !== pages.length || created.some((t) => t.id == null))
    throw Error('Window changed during restoration.')
  const ids = created.map((t) => t.id!)
  let warnings = 0
  const groups = new Map<string, { group: NonNullable<Page['group']>; ids: number[] }>()
  for (const [i, t] of pages.entries()) {
    if (t.pinned || t.muted) {
      try {
        await chrome.tabs.update(ids[i], { pinned: t.pinned, muted: t.muted })
      } catch {
        warnings++
      }
    }
    if (t.group) {
      if (!groups.has(t.group.key)) groups.set(t.group.key, { group: t.group, ids: [] })
      groups.get(t.group.key)!.ids.push(ids[i])
    }
  }
  const active = ids[pages.findIndex((t) => t.active)]
  try {
    await chrome.tabs.update(active, { active: true })
  } catch {
    warnings++
  }
  for (const { group, ids: tabIds } of groups.values()) {
    try {
      const id = await chrome.tabs.group({
        tabIds: tabIds as [number, ...number[]],
        createProperties: { windowId: win.id },
      })
      await chrome.tabGroups.update(id, {
        title: group.title,
        color: group.color as chrome.tabGroups.Color,
        collapsed: group.collapsed && !tabIds.includes(active),
      })
    } catch {
      warnings++
    }
  }
  // Window managers can reject a saved layout after a monitor has been unplugged.
  if (placement) {
    try {
      if (!('state' in placement) && win.state === 'maximized')
        await chrome.windows.update(win.id, { state: 'normal' })
      await chrome.windows.update(win.id, placement)
    } catch {
      warnings++
    }
  }
  return { id: win.id, warnings }
}

export const native: Port = {
  async load() {
    const [persisted, transient, live] = await Promise.all([
      chrome.storage.local.get('library'),
      chrome.storage.session.get('links'),
      readWindows(),
    ])
    const library = (persisted.library as Library | undefined) ?? initial()
    const links = (transient.links as Links | undefined) ?? {}
    for (const id of Object.keys(links)) {
      if (!library.workspaces.some((w) => w.id === id) || !live.windows.some((w) => w.id === links[id]))
        delete links[id]
    }
    return { ...library, links, ...live }
  },
  async persist(library) {
    try {
      await chrome.storage.local.set({ library })
    } catch {
      throw Error('Could not save locally. Free up space by deleting an old session, then try again.')
    }
  },
  async link(links) {
    await chrome.storage.session.set({ links })
  },
  create,
  focus,
  async open(url) {
    await chrome.tabs.create({ url })
  },
  async change(tab, field) {
    await chrome.tabs.update(tab.id, field === 'pin' ? { pinned: !tab.pinned } : { muted: !tab.muted })
  },
  async close(tabs, duplicates) {
    const fresh = allTabs(await native.load())
    verifyClose(fresh, tabs.map(ref), duplicates)
    await chrome.tabs.remove(tabs.map((t) => t.id))
  },
  async dashboard() {
    const url = chrome.runtime.getURL('index.html')
    const tab = (await chrome.tabs.query({ windowType: 'normal' })).find(
      (t) => !t.incognito && t.url?.split('#')[0] === url,
    )
    if (tab) await focus(tab.windowId, tab.id)
    else await chrome.tabs.create({ url })
  },
}
