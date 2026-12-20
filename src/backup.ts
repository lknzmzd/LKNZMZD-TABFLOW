import { eligible, initial, normalize, styles } from './model'
import type { Group, Library, Page, Placement, Session, Snapshot, Workspace } from './model'

const marker = 'lknzmzd.tabflow'
export const maxBackup = 12 * 1024 * 1024
type Data = Pick<Library, 'workspaces' | 'sessions'>
type Fields = Record<string, unknown>

function requireField(ok: unknown): asserts ok {
  if (!ok) throw Error('Invalid TabFlow backup. No changes were made.')
}
function object(value: unknown): Fields {
  requireField(value && typeof value === 'object' && !Array.isArray(value))
  return value as Fields
}
function list(value: unknown): unknown[] {
  requireField(Array.isArray(value))
  return value
}
function string(value: unknown) {
  requireField(typeof value === 'string')
  return value
}
function name(value: unknown) {
  const clean = string(value).trim()
  requireField(clean.length > 0 && clean.length <= 60)
  return clean
}
function date(value: unknown) {
  requireField(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000,
  )
  return value
}
function flag(value: unknown) {
  requireField(typeof value === 'boolean')
  return value
}
function group(value: unknown): Group {
  const g = object(value)
  const color = string(g.color)
  requireField(
    ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'].includes(color),
  )
  return { key: string(g.key), title: string(g.title), color, collapsed: flag(g.collapsed) }
}
function page(value: unknown): Page {
  const p = object(value)
  const url = string(p.url)
  if (!eligible(url))
    throw Error('This backup contains an unsupported or unsafe address. Nothing was imported.')
  return {
    url,
    title: string(p.title),
    pinned: flag(p.pinned),
    muted: flag(p.muted),
    active: flag(p.active),
    ...(p.group !== undefined ? { group: group(p.group) } : {}),
  }
}
function placement(value: unknown): Placement {
  const p = object(value)
  if (p.state === 'maximized') return { state: 'maximized' }
  const { left, top, width, height } = p
  function coordinate(v: unknown) {
    requireField(typeof v === 'number' && Number.isSafeInteger(v) && Math.abs(v) <= 1000000)
    return v
  }
  requireField(coordinate(width) > 0 && coordinate(height) > 0)
  return {
    left: coordinate(left),
    top: coordinate(top),
    width: coordinate(width),
    height: coordinate(height),
  }
}
function snapshot(value: unknown): Snapshot {
  const w = object(value)
  const tabs = normalize(list(w.tabs).map(page))
  requireField(tabs.length)
  return {
    focused: flag(w.focused),
    tabs,
    ...(w.placement !== undefined ? { placement: placement(w.placement) } : {}),
  }
}

// Keep the export independent from browser tab/window IDs and current live data.
export function exportBackup(data: Data) {
  return JSON.stringify({
    format: marker,
    version: 1,
    workspaces: data.workspaces.map(({ name, style, tabs, updated }) => ({
      name,
      style,
      tabs,
      updated,
    })),
    sessions: data.sessions.map(({ name, created, windows }) => ({ name, created, windows })),
  })
}

export function parseBackup(text: string): Data {
  if (new Blob([text]).size > maxBackup) throw Error('Choose a TabFlow backup of 12 MB or less.')
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw Error('Choose a valid TabFlow JSON backup.')
  }
  const data = object(raw)
  if (data.format !== marker || data.version !== 1)
    throw Error('This file is not a supported TabFlow backup.')
  const workspaces = list(data.workspaces).map((value): Workspace => {
    const w = object(value)
    const style = styles.find((s) => s === w.style)
    requireField(style)
    return {
      id: crypto.randomUUID(),
      name: name(w.name),
      style,
      updated: date(w.updated),
      tabs: normalize(list(w.tabs).map(page)),
    }
  })
  const sessions = list(data.sessions).map((value): Session => {
    const s = object(value)
    const windows = list(s.windows).map(snapshot)
    requireField(windows.length > 0)
    return { id: crypto.randomUUID(), name: name(s.name), created: date(s.created), windows }
  })
  return { workspaces, sessions }
}

// Chrome storage can return object keys in a different order than the JSON parser.
// Compare fields in a fixed order, keeping tab order and group membership significant.
function pageKey({ url, title, pinned, muted, active, group }: Page) {
  return [
    url,
    title,
    pinned,
    muted,
    active,
    group && [group.key, group.title, group.color, group.collapsed],
  ]
}
function sessionKey(s: Session) {
  const windows = s.windows.map(({ focused, placement: p, tabs }) => {
    const bounds = p && ('state' in p ? p.state : [p.left, p.top, p.width, p.height])
    return [focused, bounds, tabs.map(pageKey)]
  })
  return JSON.stringify([s.name, s.created, windows])
}
const starters = initial().workspaces
function pristine(w: Workspace, local: boolean) {
  return (
    !w.updated &&
    !w.tabs.length &&
    starters.some(
      (starter) =>
        (!local || starter.id === w.id) && starter.name === w.name && starter.style === w.style,
    )
  )
}

// Merge into a private copy. A failed parse or storage write cannot partially import a file.
export function mergeBackup(current: Data, incoming: Data) {
  const workspaces = [...current.workspaces],
    sessions = [...current.sessions]
  const names = new Map(workspaces.map((w, i) => [w.name.toLowerCase(), i]))
  let spacesAdded = 0,
    sessionsAdded = 0
  for (const w of incoming.workspaces) {
    const pages = JSON.stringify(w.tabs.map(pageKey))
    let label = w.name
    for (let n = 2; ; n++) {
      const index = names.get(label.toLowerCase())
      if (index === undefined) {
        names.set(label.toLowerCase(), workspaces.length)
        workspaces.push({ ...w, name: label })
        spacesAdded++
        break
      }
      const previous = workspaces[index]
      if (previous.style === w.style && JSON.stringify(previous.tabs.map(pageKey)) === pages) break
      // Only a pristine built-in starter may be filled in place.
      if (pristine(previous, true) && w.tabs.length) {
        workspaces[index] = { ...w, id: previous.id, name: label }
        spacesAdded++
        break
      }
      if (pristine(w, false)) break
      const suffix = ' (' + n + ')'
      label = w.name.slice(0, 60 - suffix.length).trimEnd() + suffix
    }
  }
  const existing = new Set(sessions.map(sessionKey))
  for (const session of incoming.sessions) {
    const value = sessionKey(session)
    if (existing.has(value)) continue
    existing.add(value)
    sessions.push(session)
    sessionsAdded++
  }
  sessions.sort((a, b) => b.created - a.created)
  return { workspaces, sessions, spacesAdded, sessionsAdded }
}
