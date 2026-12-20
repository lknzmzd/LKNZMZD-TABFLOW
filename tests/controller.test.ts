import { beforeEach, describe, expect, it, vi } from 'vitest'
import { execute, queue } from '../src/actions'
import {
  allTabs,
  capture,
  duplicates,
  duplicateSelection,
  eligible,
  initial,
  normalize,
  ref,
  verifyClose,
} from '../src/model'
import type { Tab, State, Port, Library } from '../src/model'

const a = 'https://example.test/work#todo',
  b = 'https://example.test/work#done'
const tab = (id: number, url = a, props: Partial<Tab> = {}): Tab => ({
  id,
  url,
  title: 'Test ' + id,
  last: id,
  pinned: false,
  active: false,
  audible: false,
  muted: false,
  windowId: 1,
  ...props,
})
const seed = (): State => ({
  ...initial(),
  links: {},
  skipped: 0,
  windows: [
    {
      id: 1,
      focused: true,
      tabs: [
        tab(1, a, { pinned: true }),
        tab(2, b, { muted: true, group: { key: 'g', title: 'Work', color: 'pink', collapsed: false } }),
        tab(3),
      ],
    },
    { id: 2, focused: false, tabs: [tab(4, b, { windowId: 2, active: true })] },
  ],
})
let state: State, port: Port
const send = (a: Parameters<typeof execute>[1]) => execute(port, a)
beforeEach(() => {
  state = seed()
  port = {
    load: async () => structuredClone(state),
    persist: async (l: Library) => {
      Object.assign(state, l)
    },
    link: async (links) => {
      state.links = links
    },
    create: vi.fn(async (win) => {
      const id = state.windows.length + 10
      state.windows.push({
        id,
        focused: true,
        tabs: win.tabs.map((t: Tab, i: number) => tab(id * 100 + i, t.url, { ...t, windowId: id })),
      })
      return { id, warnings: 0 }
    }),
    focus: vi.fn(),
    close: vi.fn(),
    open: vi.fn(),
    change: vi.fn(),
    dashboard: vi.fn(),
  }
})
describe('Address safety and duplicate review', () => {
  it('accepts standard sites, including local dev servers', () => {
    for (const url of ['http://localhost:3000', 'https://example.com/a?c=1#test'])
      expect(eligible(url)).toBe(true)
    for (const url of [
      'data:text/html,hi',
      'javascript:alert(1)',
      'file:///tmp/test',
      'chrome://settings',
      'chrome-extension://id/x',
      'http://user:pw@localhost',
      'blob:https://example.com',
      '/example.com',
      '',
    ])
      expect(eligible(url)).toBe(false)
  })
  it('keeps queries and fragments distinct, and prefers pinned or active copies', () => {
    const groups = duplicates([
      ...allTabs(state),
      tab(5, a + '1'),
      tab(6, 'https://example.test/work?v=2'),
    ])
    expect(groups.map((g) => g.map((t) => t.id))).toEqual([
      [1, 3],
      [4, 2],
    ])
  })
  it('refuses to close protected tabs or the last copy', () => {
    for (const key of ['active', 'audible', 'pinned']) {
      expect(() => verifyClose([tab(1), tab(2, a, { [key]: true })], [ref(tab(2))], true)).toThrow()
    }
    const pair = [tab(1), tab(2)]
    expect(() => verifyClose(pair, pair.map(ref), true)).toThrow()
    expect(verifyClose(pair, [ref(tab(2))], true)).toEqual([pair[1]])
  })
  it('aborts stale closures before calling Chrome', async () => {
    await expect(send({ type: 'close', refs: [ref(tab(3, b))] })).rejects.toThrow('changed')
    await expect(send({ type: 'close', refs: [ref(tab(650))] })).rejects.toThrow('changed')
    expect(port.close).not.toHaveBeenCalled()
  })
  it('blocks untrusted links on restore and open', async () => {
    const t = tab(1, 'javascript:void(0)')
    state.workspaces[0].tabs = [t]
    await expect(send({ type: 'switch', id: 'space-0' })).rejects.toThrow()
    await expect(send({ type: 'open', url: t.url })).rejects.toThrow()
    expect(port.create).not.toHaveBeenCalled()
    expect(port.open).not.toHaveBeenCalled()
  })
})
describe('Sessions', () => {
  it('preserves window structure, pins, mute, groups and chooses a recent tab when the dashboard is active', () => {
    const saved = capture(state.windows, allTabs(state))
    expect(saved).toHaveLength(2)
    expect(saved[0].tabs.map((t) => t.url)).toEqual([a, b, a])
    expect(saved[0].tabs[0].pinned).toBe(true)
    expect(saved[0].tabs[1]).toMatchObject({ muted: true, group: { title: 'Work' } })
    expect(saved[0].tabs[2].active).toBe(true)
    expect(saved[0].tabs[0]).not.toHaveProperty('id')
    expect(saved[1].focused).toBe(false)
  })
  it('restores independent windows, focused last, without closing originals', async () => {
    await send({ type: 'session', name: 'Morning', refs: allTabs(state).map(ref) })
    await send({ type: 'restore', id: state.sessions[0].id })
    expect(port.create).toHaveBeenNthCalledWith(1, state.sessions[0].windows[1])
    expect(port.create).toHaveBeenNthCalledWith(2, state.sessions[0].windows[0])
    expect(port.close).not.toHaveBeenCalled()
    expect(state.windows).toHaveLength(4)
  })
  it('leaves a recoverable snapshot on a failed restore', async () => {
    await send({ type: 'session', name: 'Review', refs: allTabs(state).map(ref) })
    vi.mocked(port.create).mockRejectedValueOnce(Error())
    await expect(send({ type: 'restore', id: state.sessions[0].id })).rejects.toThrow('intact')
    expect(state.sessions).toHaveLength(1)
  })
  it('serializes competing writes', async () => {
    const serialized = queue(port)
    await Promise.all(
      ['One', 'Two'].map((name) => serialized({ type: 'session', name, refs: allTabs(state).map(ref) })),
    )
    expect(state.sessions.map((x) => x.name)).toEqual(['Two', 'One'])
  })
})
describe('Workspaces', () => {
  it('starts with the four project names and no browsing data', () => {
    expect(state.workspaces.map((w) => w.name)).toEqual(['JARVIS', 'Work', 'Trading', 'Personal'])
    expect(state.workspaces.flatMap((w) => w.tabs)).toHaveLength(0)
  })
  it('links a full window and focuses it on repeated switches', async () => {
    await send({
      type: 'workspace',
      id: 'space-0',
      name: 'JARVIS',
      style: 'violet',
      refs: state.windows[0].tabs.map(ref),
    })
    await send({ type: 'switch', id: 'space-0' })
    expect(port.create).not.toHaveBeenCalled()
    expect(port.focus).toHaveBeenCalledWith(1, 3)
  })
  it('restores a subset once and reuses the new window', async () => {
    await send({ type: 'workspace', name: 'Lab', style: 'teal', refs: [ref(tab(3))] })
    const id = state.workspaces.at(-1)!.id
    expect(state.links[id]).toBeUndefined()
    await send({ type: 'switch', id })
    await send({ type: 'switch', id })
    expect(port.create).toHaveBeenCalledTimes(1)
    expect(port.focus).toHaveBeenCalledOnce()
  })
  it('prevents duplicate names, ambiguous empty sets and duplicate appends', async () => {
    await expect(send({ type: 'workspace', name: '  WoRk  ', style: 'blue', refs: [] })).rejects.toThrow(
      'in use',
    )
    await expect(send({ type: 'workspace', name: 'Other', style: 'blue', refs: [] })).rejects.toThrow(
      'Select',
    )
    await send({ type: 'append', id: 'space-0', refs: [ref(tab(3))] })
    await expect(send({ type: 'append', id: 'space-0', refs: [ref(tab(1))] })).rejects.toThrow(
      'already saved',
    )
  })
  it('removes a page from storage without touching live tabs', async () => {
    const w = state.workspaces[0]
    w.tabs = normalize(allTabs(state))
    await send({ type: 'removePage', id: w.id, index: 0, url: a })
    expect(state.workspaces[0].tabs).toHaveLength(3)
    expect(port.close).not.toHaveBeenCalled()
  })
})
it('reconnects one exact workspace after a restart without duplicating windows', async () => {
  state.workspaces[0].tabs = normalize(state.windows[0].tabs)
  await send({ type: 'switch', id: 'space-0' })
  expect(port.create).not.toHaveBeenCalled()
  expect(state.links['space-0']).toBe(1)
})
it('never takes ownership of an identical window linked to a different project', async () => {
  state.links['space-1'] = 1
  state.workspaces[0].tabs = normalize(state.windows[0].tabs)
  await send({ type: 'switch', id: 'space-0' })
  expect(port.create).toHaveBeenCalledTimes(1)
  expect(state.links['space-1']).toBe(1)
})

describe('Recovery', () => {
  it('only reopens tabs that really disappeared, and keeps no persistent copy', async () => {
    vi.mocked(port.close).mockImplementationOnce(async () => {
      state.windows[0].tabs = state.windows[0].tabs.filter((t) => t.id !== 2)
    })
    const saved = await send({ type: 'close', refs: state.windows[0].tabs.slice(1).map(ref) })
    expect(saved.notice).toBe('1 tab closed')
    expect(saved.recent?.[0].tabs.map((t) => t.url)).toEqual([b])
    expect(state.sessions).toEqual([])
    await send({ type: 'reopen', windows: saved.recent! })
    expect(port.create).toHaveBeenCalledOnce()
    expect(state.windows.at(-1)?.tabs[0].muted).toBe(true)
  })
  it('reopens selected tabs only, without modifying the source snapshot', async () => {
    await send({ type: 'session', name: 'Review', refs: allTabs(state).map(ref) })
    const snapshot = structuredClone(state.sessions[0])
    await send({ type: 'restore', id: snapshot.id, selection: [[1], []] })
    expect(port.create).toHaveBeenCalledOnce()
    const [{ tabs, focused }] = vi.mocked(port.create).mock.calls[0]
    expect(focused).toBe(true)
    expect(tabs).toHaveLength(1)
    expect(tabs[0]).toMatchObject({ url: b, active: true, muted: true })
    expect(state.sessions[0]).toEqual(snapshot)
  })
  it('rejects empty or stale restore selections', async () => {
    await send({ type: 'session', name: 'Review', refs: allTabs(state).map(ref) })
    for (const selection of [[[], []], [[0]], [[1], [99]]]) {
      await expect(send({ type: 'restore', id: state.sessions[0].id, selection })).rejects.toThrow()
    }
    expect(port.create).not.toHaveBeenCalled()
  })
  it('leaves storage untouched on an unsupported backup', async () => {
    const before = structuredClone(state)
    await expect(send({ type: 'import', text: '{"version":2}' })).rejects.toThrow()
    expect(state).toEqual(before)
  })
})

it('distinguishes separate groups with matching names and colors when reconnecting', async () => {
  const win = state.windows[0]
  const group = win.tabs[1].group!
  win.tabs[2].group = { ...group, key: 'other' }
  state.workspaces[0].tabs = normalize(win.tabs)
  win.tabs[2].group = group
  await send({ type: 'switch', id: 'space-0' })
  expect(port.create).toHaveBeenCalledOnce()
  expect(port.focus).not.toHaveBeenCalled()
})

it('reconnects if Chrome renumbered groups without changing membership', async () => {
  const win = state.windows[0]
  win.tabs[2].group = win.tabs[1].group
  state.workspaces[0].tabs = structuredClone(normalize(win.tabs))
  win.tabs[1].group!.key = 'new'
  await send({ type: 'switch', id: 'space-0' })
  expect(port.focus).toHaveBeenCalledOnce()
  expect(port.create).not.toHaveBeenCalled()
})

it('keeps a fallback duplicate if the chosen keeper disappears during review', () => {
  const copies = [tab(8), tab(7), tab(6)]
  const choices = new Map([
    [8, true],
    [7, false],
  ])
  const selected = (t: Tab) => choices.get(t.id)
  expect(duplicateSelection(copies, selected).map((t) => t.id)).toEqual([8, 6])
  expect(duplicateSelection([copies[0], copies[2]], selected).map((t) => t.id)).toEqual([6])
  copies[2].pinned = true
  expect(duplicateSelection([copies[0], copies[2]], selected).map((t) => t.id)).toEqual([8])
})
