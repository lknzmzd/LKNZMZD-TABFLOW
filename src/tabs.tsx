import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  FolderPlus,
  PanelTop,
  Pin,
  PinOff,
  Save,
  SlidersHorizontal,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import type { Reference, Tab } from './model'
import {
  allTabs,
  count,
  duplicates,
  duplicateSelection,
  host,
  isProtected,
  linked,
  matches,
  ref,
} from './model'
import { Empty, IconButton, Menu, PageName, Project, Select, useUI } from './ui'

function TabActions({ tab }: { tab: Tab }) {
  const { run, dialog } = useUI()
  const item = ref(tab)
  return (
    <div className="row-actions">
      <IconButton
        title={tab.pinned ? 'Unpin tab' : 'Pin tab'}
        active={tab.pinned}
        onClick={() => run({ type: 'pin', ref: item })}
      >
        <Pin size={16} fill={tab.pinned ? 'currentColor' : 'none'} />
      </IconButton>
      <Menu title={'Actions for ' + tab.title}>
        <button onClick={() => dialog({ kind: 'append', refs: [item] })}>
          <FolderPlus />
          Save to workspace
        </button>
        <button onClick={() => run({ type: 'mute', ref: item })}>
          {tab.muted ? (
            <>
              <Volume2 />
              Unmute tab
            </>
          ) : (
            <>
              <VolumeX />
              Mute tab
            </>
          )}
        </button>
        <button onClick={() => run({ type: 'pin', ref: item })}>
          {tab.pinned ? (
            <>
              <PinOff />
              Unpin tab
            </>
          ) : (
            <>
              <Pin />
              Pin tab
            </>
          )}
        </button>
        <button
          className="danger"
          onClick={() =>
            dialog({
              kind: 'confirm',
              title: 'Close this tab?',
              body: tab.title + ' will close in Chrome. Unsaved changes may be lost.',
              action: { type: 'close', refs: [item] },
              label: 'Close tab',
            })
          }
        >
          <X />
          Close tab
        </button>
      </Menu>
    </div>
  )
}
const filters = [
  ['all', 'All tabs'],
  ['pinned', 'Pinned'],
  ['audio', 'Playing audio'],
  ['duplicates', 'Duplicates'],
  ['loose', 'Unassigned'],
]
export function OpenTabs() {
  const { s, query, dialog, run, navigate } = useUI()
  const [sort, setSort] = useState(0)
  const [chosen, setChosen] = useState<Reference[]>([])
  const [windowId, chooseWindow] = useState('all')
  const [filter, setFilter] = useState('all')
  const tabs = allTabs(s)
  const dupes = new Set(
    duplicates(tabs)
      .flat()
      .map((t) => t.id),
  )
  const win = s.windows.some((w) => String(w.id) === windowId) ? windowId : 'all'
  const visible = tabs.filter((t) => {
    const workspace = linked(s, t.windowId)
    return (
      (win === 'all' || String(t.windowId) === win) &&
      matches(query, t.title, t.url, workspace?.name ?? '', t.group?.title ?? '') &&
      (filter === 'all' ||
        (filter === 'pinned' && t.pinned) ||
        (filter === 'audio' && t.audible) ||
        (filter === 'loose' && !workspace) ||
        (filter === 'duplicates' && dupes.has(t.id)))
    )
  })
  if (sort) visible.sort((a, b) => a.title.localeCompare(b.title) * sort)
  else visible.sort((a, b) => b.last - a.last)
  const checked = (t: Tab) => chosen.some((r) => r.id === t.id && r.url === t.url)
  const selected = visible.filter(checked).map(ref)
  const labels = [
    ['all', 'All windows'],
    ...s.windows.map((w, i) => [String(w.id), 'Window ' + (i + 1)]),
  ]
  const close = () =>
    dialog({
      kind: 'confirm',
      title: 'Close ' + count(selected.length) + '?',
      body: 'These tabs will close in Chrome. Save a session first if you need to reopen them. Unsaved changes may be lost.',
      action: { type: 'close', refs: selected },
      label: 'Close tabs',
    })
  return (
    <section>
      <div className="section-head">
        <h2>
          Open tabs <span className="counter">{visible.length}</span>
        </h2>
        <div className="buttons">
          <Select
            value={win}
            onChange={(v) => {
              chooseWindow(v)
              setChosen([])
            }}
            options={labels}
            title="Filter by window"
          />
          <Menu
            title="Filter tabs"
            label={
              <>
                <SlidersHorizontal size={15} />
                <span className="filter-text">
                  {filter === 'all' ? 'Filter' : filters.find((f) => f[0] === filter)?.[1]}
                </span>
              </>
            }
            selected={filter !== 'all'}
          >
            {filters.map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setFilter(id)
                  setChosen([])
                }}
              >
                {label}
                {filter === id && <Check className="push blue-text" />}
              </button>
            ))}
          </Menu>
        </div>
      </div>
      {!!selected.length && (
        <div className="bulk buttons">
          <b>{selected.length} selected</b>
          <button onClick={() => dialog({ kind: 'append', refs: selected })}>
            <FolderPlus />
            Save to workspace
          </button>
          <button onClick={() => dialog({ kind: 'session', refs: selected })}>
            <Save />
            Save session
          </button>
          <button className="danger" onClick={close}>
            <Trash2 />
            Close
          </button>
          <IconButton title="Clear selection" onClick={() => setChosen([])}>
            <X />
          </IconButton>
        </div>
      )}
      {!visible.length ? (
        <Empty title={tabs.length ? 'No matching tabs' : 'No web tabs open'}>
          {tabs.length
            ? 'Change the search or filters to see more tabs.'
            : 'Open an HTTP or HTTPS page in a normal window to get started.'}
        </Empty>
      ) : (
        <div className="panel tab-list">
          <div className="tab-row table-head">
            <input
              type="checkbox"
              aria-label="Select all visible tabs"
              checked={selected.length === visible.length}
              ref={(el) => {
                if (el) el.indeterminate = !!selected.length && selected.length !== visible.length
              }}
              onChange={(e) => setChosen(e.target.checked ? visible.map(ref) : [])}
            />
            <button
              title={
                sort === 0
                  ? 'Recent first. Sort by title'
                  : sort === 1
                    ? 'Sort descending'
                    : 'Sort by recent activity'
              }
              className="sort"
              onClick={() => setSort(sort === 0 ? 1 : sort === 1 ? -1 : 0)}
            >
              Tab name {sort === 1 ? <ArrowUp /> : sort === -1 ? <ArrowDown /> : <ArrowUpDown />}
            </button>
            <span className="ws-col">Workspace</span>
            <span className="win-col">Window</span>
            <span />
          </div>
          {visible.map((t) => {
            const ws = linked(s, t.windowId)
            const index = s.windows.findIndex((w) => w.id === t.windowId)
            return (
              <div className={'tab-row' + (checked(t) ? ' selected' : '')} key={t.id}>
                <input
                  type="checkbox"
                  aria-label={'Select ' + t.title}
                  checked={checked(t)}
                  onChange={(e) =>
                    setChosen(
                      e.target.checked ? [...selected, ref(t)] : selected.filter((r) => r.id !== t.id),
                    )
                  }
                />
                <div className="page-block">
                  <button
                    className="page-link"
                    title={'Focus ' + t.url}
                    onClick={() => run({ type: 'focus', ref: ref(t) })}
                  >
                    <PageName page={t} />
                  </button>
                  {(t.muted || t.audible) && (
                    <IconButton
                      title={t.muted ? 'Unmute' : 'Mute'}
                      onClick={() => run({ type: 'mute', ref: ref(t) })}
                    >
                      {t.muted ? <VolumeX /> : <Volume2 />}
                    </IconButton>
                  )}
                  {dupes.has(t.id) && (
                    <button
                      className="dupe"
                      title="Review duplicates"
                      onClick={() => navigate('duplicates')}
                    >
                      <Copy size={12} />
                      <span>Duplicate</span>
                    </button>
                  )}
                </div>
                <div className="ws-col">
                  {ws ? (
                    <button title={'View ' + ws.name} onClick={() => navigate(ws.id)}>
                      <Project ws={ws} />
                    </button>
                  ) : (
                    <button
                      className="assign"
                      onClick={() => dialog({ kind: 'append', refs: [ref(t)] })}
                    >
                      <FolderPlus size={14} />
                      Save to…
                    </button>
                  )}
                </div>
                <div className="win-col">
                  <PanelTop size={15} />
                  Window {index + 1}
                </div>
                <TabActions tab={t} />
              </div>
            )
          })}
        </div>
      )}
      {s.skipped > 0 && (
        <p className="footnote">
          {count(s.skipped)} excluded. Only standard HTTP and HTTPS pages are supported.
        </p>
      )}
    </section>
  )
}

export function Duplicates() {
  const { s, query, dialog, run } = useUI()
  const groups = duplicates(allTabs(s)).filter((g) => matches(query, g[0].url, ...g.map((t) => t.title)))
  const [changes, setChanges] = useState<Record<string, boolean>>({})
  const key = (t: Tab) => t.id + ':' + t.url
  const closing = groups.flatMap((g) => duplicateSelection(g, (t) => changes[key(t)])).map(ref)
  const selected = new Set(closing.map((t) => t.id))
  const keepers = new Set<number>()
  for (const group of groups) {
    const kept = group.filter((t) => !selected.has(t.id))
    if (kept.length === 1) keepers.add(kept[0].id)
  }
  const review = () =>
    dialog({
      kind: 'confirm',
      title: 'Close ' + count(closing.length, 'duplicate') + '?',
      body: 'At least one copy of each URL stays open. Check for unsaved changes in the selected tabs before closing them.',
      action: { type: 'close', refs: closing, duplicates: true },
      label: 'Close selected',
    })
  return (
    <section>
      <div className="section-head">
        <h1>
          Duplicates <span className="counter">{groups.reduce((n, g) => n + g.length - 1, 0)}</span>
        </h1>
        {!!groups.length && (
          <button className="btn primary" disabled={!closing.length} onClick={review}>
            <Copy />
            Close selected ({closing.length})
          </button>
        )}
      </div>
      {groups.length ? (
        <p className="description">
          Select copies to close. TabFlow protects pinned, active and audio-playing tabs.
        </p>
      ) : (
        <Empty title={query ? 'No matches' : 'No duplicate tabs'}>
          All open pages with the same full address appear here.
        </Empty>
      )}
      {groups.map((g) => (
        <div key={g[0].url} className="panel group">
          <div className="group-head">
            <Copy size={17} />
            <b>{host(g[0].url)}</b>
            <span>{g.length} copies</span>
          </div>
          {g.map((t) => {
            const chosen = selected.has(t.id)
            return (
              <div className="simple-row" key={t.id}>
                <input
                  type="checkbox"
                  aria-label={'Close copy of ' + t.title}
                  checked={chosen}
                  disabled={isProtected(t) || keepers.has(t.id)}
                  onChange={(e) => setChanges({ ...changes, [key(t)]: e.target.checked })}
                />
                <button
                  className="page-link"
                  title={t.url}
                  onClick={() => run({ type: 'focus', ref: ref(t) })}
                >
                  <PageName page={t} />
                </button>
                <span className="win-col">
                  Window {s.windows.findIndex((w) => w.id === t.windowId) + 1}
                </span>
                <span className={chosen ? 'danger' : 'muted'}>
                  {t.pinned
                    ? 'Pinned'
                    : t.active
                      ? 'Active'
                      : t.audible
                        ? 'Playing audio'
                        : chosen
                          ? 'Close'
                          : 'Keep'}
                </span>
              </div>
            )
          })}
        </div>
      ))}
    </section>
  )
}
