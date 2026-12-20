import { useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  CopyPlus,
  FolderOpen,
  LayoutGrid,
  List,
  PanelTop,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Save,
  Trash2,
  X,
} from 'lucide-react'
import { allTabs, count, linked, matches, ref } from './model'
import type { Workspace } from './model'
import { Brand, Fav, Glyph, Scene } from './art'
import { Empty, IconButton, Menu, PageName, Stack, useUI, date } from './ui'

function Actions({ ws }: { ws: Workspace }) {
  const { s, navigate, dialog } = useUI()
  const win = s.windows.find((w) => w.id === s.links[ws.id])
  return (
    <Menu title={'Options for ' + ws.name}>
      <button onClick={() => navigate(ws.id)}>
        <FolderOpen />
        View saved tabs
      </button>
      <button onClick={() => dialog({ kind: 'edit', workspace: ws })}>
        <Pencil />
        Edit workspace
      </button>
      <button onClick={() => dialog({ kind: 'workspace', workspace: ws, refs: win?.tabs.map(ref) })}>
        <RefreshCw />
        {ws.tabs.length ? 'Replace saved tabs' : 'Choose tabs'}
      </button>
      <button
        className="danger"
        onClick={() =>
          dialog({
            kind: 'confirm',
            title: 'Delete ' + ws.name + '?',
            body: 'The saved workspace will be removed. Open windows and saved sessions will stay intact.',
            action: { type: 'deleteWorkspace', id: ws.id },
            label: 'Delete workspace',
          })
        }
      >
        <Trash2 />
        Delete workspace
      </button>
    </Menu>
  )
}
export function Workspaces() {
  const { s, switchTo, dialog, query } = useUI()
  const [list, setList] = useState(false)
  const items = s.workspaces.filter((w) =>
    matches(query, w.name, ...w.tabs.flatMap((t) => [t.title, t.url])),
  )
  return (
    <section>
      <div className="section-head">
        <h1>
          Workspaces <span className="counter">{items.length}</span>
        </h1>
        <div className="toggle">
          <IconButton title="Grid view" active={!list} onClick={() => setList(false)}>
            <LayoutGrid />
          </IconButton>
          <IconButton title="List view" active={list} onClick={() => setList(true)}>
            <List />
          </IconButton>
        </div>
      </div>
      {!items.length ? (
        <Empty title={query ? 'No matching workspaces' : 'Save your first project'}>
          <button className="btn" onClick={() => dialog({ kind: 'workspace' })}>
            <Plus />
            New workspace
          </button>
        </Empty>
      ) : (
        <div className={list ? 'cards list' : 'cards'}>
          {items.map((ws) => {
            const active = s.windows.some((w) => w.focused && s.links[ws.id] === w.id)
            return (
              <article className={'card ' + ws.style} key={ws.id}>
                <button
                  type="button"
                  className="switch"
                  aria-label={(ws.tabs.length ? 'Switch to ' : 'Set up ') + ws.name}
                  onClick={() => switchTo(ws)}
                >
                  <div className="cover">
                    <Scene style={ws.style} />
                    <div className="tile">
                      <Glyph style={ws.style} size={22} />
                    </div>
                  </div>
                  <div className="card-body">
                    <div className="card-title">
                      <b>{ws.name}</b>
                      {active && <span className="live">Active</span>}
                    </div>
                    <div className="card-stats">
                      {ws.tabs.length ? (
                        <>
                          <span>{count(ws.tabs.length)}</span>
                          <Stack tabs={ws.tabs} max={3} />
                        </>
                      ) : (
                        <span className="add-hint">
                          <Plus size={14} /> Choose tabs
                        </span>
                      )}
                    </div>
                  </div>
                </button>
                <Actions ws={ws} />
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}

export function WorkspaceDetail({ ws }: { ws: Workspace }) {
  const { s, dialog, query, navigate, switchTo, run } = useUI()
  const win = s.windows.find((w) => w.id === s.links[ws.id])
  const pages = ws.tabs.map((t, i) => ({ t, i })).filter(({ t }) => matches(query, t.title, t.url))
  const edit = () => dialog({ kind: 'workspace', workspace: ws, refs: win?.tabs.map(ref) })
  return (
    <section>
      <button className="back" onClick={() => navigate('overview')}>
        <ArrowLeft />
        Overview
      </button>
      <div className={'hero panel ' + ws.style}>
        <div className="hero-art">
          <Scene style={ws.style} />
        </div>
        <div className="hero-content">
          <h1>
            <Glyph style={ws.style} size={24} />
            {ws.name}
          </h1>
          <p>
            {count(ws.tabs.length)} saved{ws.updated ? ' · ' + date(ws.updated) : ''}
          </p>
          <div className="buttons">
            <button className="btn primary" onClick={() => switchTo(ws)}>
              <ArrowUpRight />
              {!ws.tabs.length ? 'Choose tabs' : win ? 'Focus window' : 'Open workspace'}
            </button>
            {ws.tabs.length > 0 && (
              <button className="btn" onClick={edit}>
                <RefreshCw />
                Replace saved tabs
              </button>
            )}
            <Actions ws={ws} />
          </div>
        </div>
      </div>
      <div className="section-head">
        <h2>
          Saved tabs <span className="counter">{pages.length}</span>
        </h2>
      </div>
      {pages.length ? (
        <div className="panel">
          {pages.map(({ t, i }) => (
            <div className="simple-row" key={i}>
              <button
                className="page-link"
                title={'Open ' + t.url}
                onClick={() => run({ type: 'open', url: t.url })}
              >
                <PageName page={t} />
                {t.pinned && <Pin className="blue-text" size={16} />}
              </button>
              {t.group && <small>{t.group.title}</small>}
              <IconButton
                title="Remove from workspace"
                onClick={() =>
                  dialog({
                    kind: 'confirm',
                    title: 'Remove saved page?',
                    body:
                      t.title + ' will be removed from ' + ws.name + '. Its open tabs are unaffected.',
                    action: { type: 'removePage', id: ws.id, index: i, url: t.url },
                    label: 'Remove page',
                  })
                }
              >
                <X />
              </IconButton>
            </div>
          ))}
        </div>
      ) : (
        <Empty title={query ? 'No matches' : 'No saved tabs'}>
          <button className="btn" onClick={edit}>
            <CopyPlus />
            Choose tabs
          </button>
        </Empty>
      )}
    </section>
  )
}
export function Popup() {
  const { s, switchTo, run, dialog } = useUI()
  const [q, setQ] = useState('')
  const tabs = allTabs(s)
  const spaces = s.workspaces.filter((w) => matches(q, w.name))
  const results = q.trim()
    ? tabs.filter((t) => matches(q, t.title, t.url, linked(s, t.windowId)?.name || ''))
    : []
  return (
    <div className="quick">
      <header>
        <Brand />
        <IconButton title="Open dashboard" onClick={() => run({ type: 'dashboard' })}>
          <ArrowUpRight />
        </IconButton>
      </header>
      <label className="search">
        <Search />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find a workspace or tab"
          aria-label="Find a workspace or tab"
        />
      </label>
      <div className="quick-scroll">
        {spaces.length > 0 && <div className="eyebrow">Workspaces</div>}
        {spaces.map((w) => {
          const active = s.windows.some((win) => win.focused && s.links[w.id] === win.id)
          return (
            <button className={'quick-row ' + w.style} key={w.id} onClick={() => switchTo(w)}>
              <div className="tile">
                <Glyph style={w.style} />
              </div>
              <b>{w.name}</b>
              {active && <Check size={14} className="blue-text" />}
              <small>{w.tabs.length ? count(w.tabs.length) : 'Set up'}</small>
              <ChevronRight size={15} />
            </button>
          )
        })}
        {!!results.length && <div className="eyebrow">Open tabs</div>}
        {results.map((t) => (
          <button
            className="quick-row"
            key={t.id}
            title={t.url}
            onClick={() => run({ type: 'focus', ref: ref(t) })}
          >
            <Fav url={t.url} />
            <b>{t.title}</b>
            <ArrowUpRight size={16} />
          </button>
        ))}
        {!results.length && !spaces.length && (
          <p>{q ? 'No matches' : 'Create a workspace in the dashboard.'}</p>
        )}
      </div>
      <button className="btn" onClick={() => dialog({ kind: 'session' })}>
        <Save />
        Save session
      </button>
      <button className="btn primary" onClick={() => run({ type: 'dashboard' })}>
        <PanelTop />
        Open dashboard
      </button>
    </div>
  )
}
