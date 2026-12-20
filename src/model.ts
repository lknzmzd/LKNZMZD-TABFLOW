export const styles = ['violet', 'blue', 'teal', 'orange', 'rose', 'indigo'] as const
export type Style = (typeof styles)[number]
export type Group = { key: string; title: string; color: string; collapsed: boolean }
export type Page = {
  url: string
  title: string
  pinned: boolean
  muted: boolean
  active: boolean
  group?: Group
}
export type Tab = Page & { id: number; windowId: number; audible: boolean; last: number }
export type Placement =
  { state: 'maximized' } | { left: number; top: number; width: number; height: number }
export type LiveWindow = { id: number; focused: boolean; tabs: Tab[]; placement?: Placement }
export type Snapshot = { tabs: Page[]; focused: boolean; placement?: Placement }
export type Workspace = { id: string; name: string; style: Style; tabs: Page[]; updated: number }
export type Session = { id: string; name: string; windows: Snapshot[]; created: number }
export type Library = { workspaces: Workspace[]; sessions: Session[]; dark: boolean }
export type Links = Record<string, number>
export type State = Library & { links: Links; windows: LiveWindow[]; skipped: number }
export type Reference = Pick<Tab, 'id' | 'url'>
export type Intent =
  | { type: 'read' | 'theme' | 'dashboard' | 'reset' }
  | { type: 'workspace'; name: string; style: Style; refs: Reference[]; id?: string }
  | { type: 'edit'; id: string; name: string; style: Style }
  | { type: 'append'; id: string; refs: Reference[] }
  | { type: 'removePage'; id: string; index: number; url: string }
  | { type: 'session'; name: string; refs: Reference[] }
  | { type: 'switch' | 'deleteWorkspace' | 'deleteSession'; id: string }
  | { type: 'restore'; id: string; selection?: number[][] }
  | { type: 'reopen'; windows: Snapshot[] }
  | { type: 'import'; text: string }
  | { type: 'focus' | 'pin' | 'mute'; ref: Reference }
  | { type: 'close'; refs: Reference[]; duplicates?: boolean }
  | { type: 'open'; url: string }
export type Result = { state: State; notice?: string; recent?: Snapshot[] }
export interface Port {
  load(): Promise<State>
  persist(library: Library): Promise<void>
  link(links: Links): Promise<void>
  create(win: Snapshot): Promise<{ id: number; warnings: number }>
  focus(windowId: number, tabId?: number): Promise<void>
  open(url: string): Promise<void>
  close(tabs: Tab[], duplicates: boolean): Promise<void>
  change(tab: Tab, field: 'pin' | 'mute'): Promise<void>
  dashboard(): Promise<void>
  reset?(): Promise<void>
}

export function initial(): Library {
  return {
    dark: false,
    sessions: [],
    workspaces: ['JARVIS', 'Work', 'Trading', 'Personal'].map((name, i) => ({
      id: 'space-' + i,
      name,
      style: styles[i],
      updated: 0,
      tabs: [],
    })),
  }
}

export function eligible(url: string) {
  try {
    const u = new URL(url)
    return (u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password
  } catch {
    return false
  }
}
export const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'Page'
  }
}
export const matches = (query: string, ...items: string[]) =>
  query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((q) => items.some((s) => s.toLowerCase().includes(q)))
export const count = (n: number, s = 'tab') => n + ' ' + s + (n === 1 ? '' : 's')
export const ref = ({ id, url }: Tab): Reference => ({ id, url })
export const allTabs = (state: State) => state.windows.flatMap((w) => w.tabs)
export const linked = (s: State, windowId: number) =>
  s.workspaces.find((w) => s.links[w.id] === windowId)
export const isProtected = (t: Tab) => t.pinned || t.active || t.audible

// Match full addresses only. Hash routes and query parameters can be distinct documents.
export function duplicates(tabs: Tab[]) {
  const groups = new Map<string, Tab[]>()
  for (const t of tabs) {
    if (!groups.has(t.url)) groups.set(t.url, [])
    groups.get(t.url)!.push(t)
  }
  const score = (t: Tab) => 4 * Number(t.pinned) + 2 * Number(t.active) + Number(t.audible)
  return [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g) => g.sort((a, b) => score(b) - score(a) || b.last - a.last))
}
// The chosen keeper may leave the group during a live refresh. In that case
// fall back to the highest-ranked copy before showing the close count.
export function duplicateSelection(group: Tab[], choice: (tab: Tab) => boolean | undefined) {
  const selected = group.filter((t, i) => !isProtected(t) && (choice(t) ?? i !== 0))
  return selected.length === group.length ? selected.slice(1) : selected
}
export function normalize(pages: Page[]): Page[] {
  const sorted = [...pages].sort((a, b) => Number(b.pinned) - Number(a.pinned))
  const active = Math.max(
    0,
    sorted.findIndex((t) => t.active),
  )
  return sorted.map(({ url, title, pinned, muted, group }, i) => ({
    url,
    title,
    pinned,
    muted,
    active: i === active,
    ...(group && !pinned ? { group } : {}),
  }))
}
export function capture(windows: LiveWindow[], selected: Tab[]): Snapshot[] {
  const ids = new Set(selected.map((t) => t.id))
  const result = windows
    .map((w) => {
      const tabs = w.tabs.filter((t) => ids.has(t.id))
      const recent = tabs.find((t) => t.active) ?? [...tabs].sort((a, b) => b.last - a.last)[0]
      return {
        focused: w.focused,
        placement: w.placement,
        tabs: normalize(tabs.map((t) => ({ ...t, active: t === recent }))),
      }
    })
    .filter((w) => w.tabs.length)
  if (result.length && !result.some((w) => w.focused)) result[0].focused = true
  return result
}
export function checkRefs(tabs: Tab[], refs: Reference[]) {
  const index = new Map(tabs.map((t) => [t.id, t]))
  if (!refs.length) throw Error('Select at least one tab.')
  const found = refs.map((r) => {
    const t = index.get(r.id)
    if (!t || t.url !== r.url) throw Error('A tab changed. Review your selection and try again.')
    return t
  })
  if (new Set(found).size !== found.length) throw Error('Select each tab only once.')
  return found
}
export function verifyClose(tabs: Tab[], refs: Reference[], onlyDuplicates: boolean) {
  const closing = checkRefs(tabs, refs)
  if (onlyDuplicates) {
    const keep = new Set(tabs.filter((t) => !closing.includes(t)).map((t) => t.url))
    if (closing.some((t) => !keep.has(t.url) || isProtected(t)))
      throw Error('A copy is now protected or unique. Review duplicates again.')
  }
  return closing
}

// Rows are indexed within the immutable saved session. Only stored addresses
// are used, so tab selection cannot introduce a different URL.
export function selectedWindows(windows: Snapshot[], selection?: number[][]): Snapshot[] {
  if (selection === undefined) return windows
  if (selection.length !== windows.length) throw Error('Review the session selection again.')
  const picked = windows.flatMap((win, i) => {
    const rows = new Set(selection[i])
    if ([...rows].some((j) => !Number.isInteger(j) || j < 0 || j >= win.tabs.length))
      throw Error('Invalid saved tab selection.')
    if (!rows.size) return []
    return [{ ...win, tabs: normalize(win.tabs.filter((_, index) => rows.has(index))) }]
  })
  if (!picked.length) throw Error('Choose at least one saved tab.')
  if (!picked.some((w) => w.focused)) picked[0].focused = true
  return picked
}
