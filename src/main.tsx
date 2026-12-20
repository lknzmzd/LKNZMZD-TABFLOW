import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Copy,
  History,
  HardDrive,
  LayoutDashboard,
  Menu,
  Moon,
  PanelTop,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react'
import { send, watch } from './bridge'
import { allTabs, duplicates } from './model'
import type { Intent, State, Workspace, Snapshot } from './model'
import { Context, IconButton, Notice, useUI } from './ui'
import type { Modal } from './ui'
import { Brand, Glyph } from './art'
import { Workspaces, WorkspaceDetail, Popup } from './workspaces'
import { Duplicates, OpenTabs } from './tabs'
import { Sessions } from './sessions'
import { Dialog } from './modal'
import './style.css'

const popup = document.body.classList.contains('popup')
function Sidebar({ open }: { open: boolean }) {
  const { s, view, navigate, dialog } = useUI()
  const tabs = allTabs(s)
  const rows = [
    ['overview', 'Overview', LayoutDashboard, undefined],
    ['tabs', 'Open tabs', PanelTop, tabs.length],
    ['sessions', 'Saved sessions', History, s.sessions.length],
    ['duplicates', 'Duplicates', Copy, duplicates(tabs).reduce((a, g) => a + g.length - 1, 0)],
  ] as const
  return (
    <aside className={open ? 'show' : ''}>
      <button className="logo-link" onClick={() => navigate('overview')}>
        <Brand />
      </button>
      <nav>
        {rows.map(([id, label, Icon, number]) => (
          <button key={id} className={view === id ? 'active' : ''} onClick={() => navigate(id)}>
            <Icon />
            {label}
            {number !== undefined && (
              <span className={id === 'duplicates' && number ? 'warning' : ''}>{number}</span>
            )}
          </button>
        ))}
      </nav>
      <div className="divider" />
      <div className="eyebrow">
        Workspaces
        <IconButton title="Create workspace" onClick={() => dialog({ kind: 'workspace' })}>
          <Plus />
        </IconButton>
      </div>
      <nav className="projects">
        {s.workspaces.map((w) => (
          <button
            className={w.style + (view === w.id ? ' active' : '')}
            key={w.id}
            onClick={() => navigate(w.id)}
            title={'View ' + w.name}
          >
            <Glyph style={w.style} />
            <b>{w.name}</b>
            {s.windows.some((win) => win.focused && s.links[w.id] === win.id) && <i className="dot" />}
          </button>
        ))}
      </nav>
      <div className="side-bottom">
        <nav>
          <button onClick={() => dialog({ kind: 'backups' })}>
            <HardDrive />
            Local backups
          </button>
          <button onClick={() => dialog({ kind: 'settings' })}>
            <Settings />
            Settings
          </button>
        </nav>
        <div className="divider" />
        <div className="local">
          <ShieldCheck size={17} />
          {__DEMO__ ? 'Offline preview' : 'Stored locally'}
        </div>
      </div>
    </aside>
  )
}
function Dashboard({
  drawer,
  setDrawer,
  setQuery,
}: {
  drawer: boolean
  setDrawer: (open: boolean) => void
  setQuery: (q: string) => void
}) {
  const { s, view, query, dialog, run } = useUI()
  const search = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog')) return
      if (e.key === 'Escape') {
        setQuery('')
        setDrawer(false)
        search.current?.blur()
      }
      if (
        (e.key === '/' && document.activeElement !== search.current) ||
        ((e.metaKey || e.ctrlKey) && e.key === 'k')
      ) {
        e.preventDefault()
        search.current?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const ws = s.workspaces.find((w) => w.id === view)
  const overview = view === 'overview' || (!ws && !['tabs', 'sessions', 'duplicates'].includes(view))
  return (
    <div className="shell">
      {drawer && <div className="scrim" onClick={() => setDrawer(false)} />}
      <Sidebar open={drawer} />
      <div className="main">
        <header className="top">
          <div className="top-inner">
            <IconButton extra="hamburger" title="Navigation" onClick={() => setDrawer(true)}>
              <Menu />
            </IconButton>
            <label className="search">
              <Search />
              <input
                ref={search}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  overview
                    ? 'Search tabs, workspaces, sessions…'
                    : view === 'sessions'
                      ? 'Search sessions…'
                      : 'Search tabs…'
                }
                aria-label="Search"
              />
              {query ? (
                <IconButton title="Clear search" onClick={() => setQuery('')}>
                  <X />
                </IconButton>
              ) : (
                <kbd>/</kbd>
              )}
            </label>
            <div className="buttons">
              <IconButton
                extra="theme"
                title={s.dark ? 'Light mode' : 'Dark mode'}
                onClick={() => run({ type: 'theme' })}
              >
                {s.dark ? <Sun /> : <Moon />}
              </IconButton>
              <button
                className="btn save"
                title="Save session"
                aria-label="Save session"
                onClick={() => dialog({ kind: 'session' })}
              >
                <Save />
                <span>Save session</span>
              </button>
              <button
                className="btn primary"
                title="New workspace"
                aria-label="New workspace"
                onClick={() => dialog({ kind: 'workspace' })}
              >
                <Plus />
                <span>New workspace</span>
              </button>
            </div>
          </div>
        </header>
        <main>
          {overview && <Workspaces />}
          {(overview || view === 'tabs') && <OpenTabs key={view} />}
          {view === 'duplicates' && <Duplicates />}
          {(view === 'sessions' || (overview && query.trim())) && <Sessions />}
          {ws && <WorkspaceDetail ws={ws} />}
        </main>
      </div>
    </div>
  )
}

function App() {
  const [s, setState] = useState<State>()
  const [view, setView] = useState('overview')
  const [query, setQuery] = useState('')
  const [drawer, setDrawer] = useState(false)
  const [modal, setModal] = useState<Modal | null>(null)
  const [notice, setNotice] = useState('')
  const [recent, setRecent] = useState<Snapshot[]>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const version = useRef(0)
  const refresh = useCallback(async () => {
    if (lock.current) return
    const id = ++version.current
    try {
      const r = await send({ type: 'read' })
      if (id === version.current) setState(r.state)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])
  useEffect(() => {
    refresh()
    return watch(refresh)
  }, [refresh])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(
      () => {
        setNotice('')
        setRecent(undefined)
      },
      recent ? 15000 : 3000,
    )
    return () => clearTimeout(timer)
  }, [notice, recent])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', !!s?.dark)
  }, [s?.dark])
  const dialog = (m: Modal | null) => {
    setModal(m)
    setError('')
    setDrawer(false)
  }
  const navigate = (id: string) => {
    setView(id)
    setQuery('')
    setDrawer(false)
    window.scrollTo(0, 0)
  }
  const run = async (action: Intent, after?: () => void) => {
    if (lock.current) return
    lock.current = true
    version.current++
    setBusy(true)
    setError('')
    setNotice('')
    setRecent(undefined)
    try {
      const result = await send(action)
      setState(result.state)
      if (result.notice) setNotice(result.notice)
      setRecent(result.recent)
      if (__DEMO__ && ['focus', 'open'].includes(action.type)) setNotice('Preview tab activated')
      after?.()
      if (!__DEMO__ && popup && ['focus', 'switch', 'dashboard'].includes(action.type)) window.close()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      lock.current = false
      setBusy(false)
      refresh()
    }
  }
  const switchTo = (workspace: Workspace) =>
    workspace.tabs.length
      ? void run({ type: 'switch', id: workspace.id })
      : dialog({ kind: 'workspace', workspace })
  if (!s)
    return (
      <div className="loading">
        <Brand />
        {error && (
          <>
            <p>{error}</p>
            <button className="btn" onClick={() => location.reload()}>
              Reload
            </button>
          </>
        )}
      </div>
    )
  return (
    <Context.Provider value={{ s, view, query, navigate, dialog, run, switchTo, busy, popup }}>
      {popup ? <Popup /> : <Dashboard drawer={drawer} setDrawer={setDrawer} setQuery={setQuery} />}
      {modal && <Dialog modal={modal} key={modal.kind} error={error} />}
      {!modal && (error || notice) && (
        <Notice
          error={!!error}
          text={error || notice}
          reopen={!error && recent ? () => void run({ type: 'reopen', windows: recent }) : undefined}
          close={() => {
            setNotice('')
            setRecent(undefined)
            setError('')
          }}
        />
      )}
      {busy && <div className="busy" />}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
