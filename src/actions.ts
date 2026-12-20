import { mergeBackup, parseBackup } from './backup'
import {
  selectedWindows,
  allTabs,
  capture,
  checkRefs,
  count,
  eligible,
  linked,
  normalize,
  verifyClose,
} from './model'
import type { Intent, Port, Result, Snapshot, State, Workspace } from './model'

function cleanName(value: string) {
  const name = value.trim()
  if (!name || name.length > 60) throw Error('Use a name between 1 and 60 characters.')
  return name
}
function getWorkspace(s: State, id: string): Workspace {
  const result = s.workspaces.find((w) => w.id === id)
  if (!result) throw Error('This workspace no longer exists.')
  return result
}
function checkName(s: State, name: string, id?: string) {
  const clean = cleanName(name)
  if (s.workspaces.some((w) => w.id !== id && w.name.toLowerCase() === clean.toLowerCase()))
    throw Error('That workspace name is already in use.')
  return clean
}

async function restore(port: Port, snapshots: Snapshot[]) {
  if (!snapshots.length || snapshots.some((w) => !w.tabs.length || w.tabs.some((t) => !eligible(t.url))))
    throw Error('No safe pages to restore.')
  const created: { id: number; warnings: number }[] = []
  // Open the previously focused window last. Never replace or remove existing windows.
  for (const win of [...snapshots].sort((a, b) => Number(a.focused) - Number(b.focused))) {
    try {
      created.push(await port.create(win))
    } catch {
      throw Error(
        'Restore stopped. Check the windows already opened before retrying. Your saved tabs are intact.',
      )
    }
  }
  return { id: created[created.length - 1].id, warnings: created.reduce((a, w) => a + w.warnings, 0) }
}
export async function execute(port: Port, action: Intent): Promise<Result> {
  const s = await port.load()
  const tabs = allTabs(s)
  let notice: string | undefined
  let dirty = false,
    relink = false
  const bind = (id: string, selected: typeof tabs) => {
    // Only claim a complete unassigned window. A subset stays a standalone snapshot.
    delete s.links[id]
    const win = s.windows.find((w) => w.id === selected[0].windowId)
    if (
      win &&
      selected.length === win.tabs.length &&
      selected.every((t) => t.windowId === win.id) &&
      !linked(s, win.id)
    ) {
      s.links[id] = win.id
    }
    relink = true
  }
  switch (action.type) {
    case 'read':
      return { state: s }
    case 'import': {
      const data = mergeBackup(s, parseBackup(action.text))
      if (!data.spacesAdded && !data.sessionsAdded)
        return { state: s, notice: 'Everything in this backup is already saved' }
      s.workspaces = data.workspaces
      s.sessions = data.sessions
      dirty = true
      notice =
        'Imported ' +
        count(data.spacesAdded, 'workspace') +
        ' and ' +
        count(data.sessionsAdded, 'session')
      break
    }
    case 'theme':
      s.dark = !s.dark
      dirty = true
      break
    case 'reset':
      await port.reset?.()
      break
    case 'dashboard':
      await port.dashboard()
      break
    case 'workspace': {
      const name = checkName(s, action.name, action.id)
      const selected = checkRefs(tabs, action.refs)
      const saved = normalize(capture(s.windows, selected).flatMap((w) => w.tabs))
      const id = action.id ?? crypto.randomUUID()
      const ws = { id, name, style: action.style, updated: Date.now(), tabs: saved }
      if (action.id) Object.assign(getWorkspace(s, id), ws)
      else s.workspaces.push(ws)
      bind(id, selected)
      dirty = true
      notice = name + ' saved · ' + count(saved.length)
      break
    }
    case 'edit': {
      const ws = getWorkspace(s, action.id)
      ws.name = checkName(s, action.name, ws.id)
      ws.style = action.style
      dirty = true
      notice = 'Workspace updated'
      break
    }
    case 'append': {
      const ws = getWorkspace(s, action.id)
      const selected = checkRefs(tabs, action.refs)
      const urls = new Set(ws.tabs.map((t) => t.url))
      const extra = capture(s.windows, selected)
        .flatMap((w) => w.tabs)
        .filter((t) => {
          if (urls.has(t.url)) return false
          urls.add(t.url)
          return true
        })
      if (!extra.length) throw Error('These pages are already saved in ' + ws.name + '.')
      ws.tabs = normalize([...ws.tabs, ...extra.map((t) => ({ ...t, active: false }))])
      ws.updated = Date.now()
      // The window no longer represents this saved set. The next switch opens the new set.
      if (s.links[ws.id] && !selected.every((t) => t.windowId === s.links[ws.id])) {
        delete s.links[ws.id]
        relink = true
      }
      dirty = true
      notice = count(extra.length) + ' saved to ' + ws.name
      break
    }
    case 'removePage': {
      const ws = getWorkspace(s, action.id)
      if (ws.tabs[action.index]?.url !== action.url)
        throw Error('This workspace has changed. Try again.')
      ws.tabs = normalize(ws.tabs.filter((_, i) => i !== action.index))
      ws.updated = Date.now()
      delete s.links[ws.id]
      relink = true
      dirty = true
      notice = 'Page removed from saved workspace'
      break
    }
    case 'session': {
      const windows = capture(s.windows, checkRefs(tabs, action.refs))
      s.sessions.unshift({
        id: crypto.randomUUID(),
        windows,
        name: cleanName(action.name),
        created: Date.now(),
      })
      dirty = true
      notice = 'Session saved · ' + count(windows.length, 'window')
      break
    }
    case 'switch': {
      const ws = getWorkspace(s, action.id)
      let live = s.windows.find((w) => w.id === s.links[ws.id] && w.tabs.length)
      if (!live && ws.tabs.length) {
        // Chrome may have already reopened this exact window after a restart.
        // Never take a different project's window or guess among ambiguous matches.
        const candidates = s.windows.filter(
          (w) =>
            !linked(s, w.id) &&
            w.tabs.length === ws.tabs.length &&
            w.tabs.every((t, i) => {
              const page = ws.tabs[i]
              return (
                t.url === page.url &&
                t.pinned === page.pinned &&
                t.muted === page.muted &&
                t.group?.title === page.group?.title &&
                t.group?.color === page.group?.color &&
                // Chrome can renumber groups on restart. Compare boundaries within each window.
                (!t.group ||
                  i === 0 ||
                  (t.group.key === w.tabs[i - 1].group?.key) ===
                    (page.group?.key === ws.tabs[i - 1].group?.key))
              )
            }),
        )
        if (candidates.length === 1) {
          live = candidates[0]
          s.links[ws.id] = live.id
          relink = true
        }
      }
      if (live) {
        const tab = live.tabs.find((t) => t.active) ?? [...live.tabs].sort((a, b) => b.last - a.last)[0]
        await port.focus(live.id, tab.id)
      } else {
        const result = await restore(port, [{ focused: true, tabs: ws.tabs }])
        s.links[ws.id] = result.id
        relink = true
        if (result.warnings) notice = 'Opened with some tab settings unavailable'
      }
      notice ??= 'Switched to ' + ws.name
      break
    }
    case 'restore': {
      const session = s.sessions.find((x) => x.id === action.id)
      if (!session) throw Error('Session no longer available.')
      const picked = selectedWindows(session.windows, action.selection)
      const result = await restore(port, picked)
      notice = result.warnings
        ? 'Restored with some window or tab settings unavailable'
        : 'Restored ' + count(picked.length, 'window')
      break
    }
    case 'reopen': {
      const result = await restore(port, action.windows)
      notice = result.warnings
        ? 'Reopened with some settings unavailable'
        : 'Reopened ' + count(action.windows.flatMap((w) => w.tabs).length) + ' in new windows'
      break
    }
    case 'deleteWorkspace':
      s.workspaces = s.workspaces.filter((w) => w.id !== action.id)
      delete s.links[action.id]
      relink = true
      dirty = true
      notice = 'Workspace deleted'
      break
    case 'deleteSession':
      s.sessions = s.sessions.filter((w) => w.id !== action.id)
      dirty = true
      notice = 'Session deleted'
      break
    case 'focus':
    case 'pin':
    case 'mute': {
      const [tab] = checkRefs(tabs, [action.ref])
      if (action.type === 'focus') await port.focus(tab.windowId, tab.id)
      else await port.change(tab, action.type)
      break
    }
    case 'open':
      if (!eligible(action.url)) throw Error('This address cannot be opened.')
      await port.open(action.url)
      break
    case 'close': {
      const closing = verifyClose(tabs, action.refs, !!action.duplicates)
      await port.close(closing, !!action.duplicates)
      const next = await port.load()
      const liveIds = new Set(allTabs(next).map((t) => t.id))
      const gone = closing.filter((t) => !liveIds.has(t.id))
      // Keep the recovery data in the dashboard only, never on disk.
      return {
        state: next,
        notice: gone.length ? count(gone.length) + ' closed' : 'No tabs closed',
        recent: gone.length ? capture(s.windows, gone) : undefined,
      }
    }
  }
  if (dirty) await port.persist({ workspaces: s.workspaces, sessions: s.sessions, dark: s.dark })
  if (relink) await port.link(s.links)
  return { state: await port.load(), notice }
}
export function queue(port: Port) {
  let pending: Promise<unknown> = Promise.resolve()
  return (action: Intent) => {
    const task = pending.then(() => execute(port, action))
    pending = task.catch(() => {})
    return task
  }
}
