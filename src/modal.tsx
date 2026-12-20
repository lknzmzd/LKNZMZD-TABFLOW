import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  HardDrive,
  Monitor,
  Moon,
  PanelTop,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react'
import { allTabs, count, ref, styles } from './model'
import type { Reference, Style } from './model'
import { Backups, SessionDetails } from './recovery'
import { date, IconButton, useUI } from './ui'
import type { Modal } from './ui'
import { Glyph } from './art'

function SaveForm({ modal: m }: { modal: Extract<Modal, { kind: 'session' | 'workspace' | 'edit' }> }) {
  const { s, run, dialog, busy } = useUI()
  const ws = m.kind === 'session' ? undefined : m.workspace
  const editing = m.kind === 'edit',
    session = m.kind === 'session'
  const tabs = allTabs(s)
  const current = s.windows.find((w) => w.focused)
  const [name, setName] = useState(ws?.name ?? (session ? 'Session · ' + date(Date.now()) : ''))
  const [style, setStyle] = useState<Style>(ws?.style ?? styles[s.workspaces.length % styles.length])
  const [scope, setScope] = useState(
    !editing && m.refs ? 'choose' : session || !current ? 'all' : 'current',
  )
  const [custom, select] = useState<Reference[]>(() => (m.kind === 'edit' ? [] : (m.refs ?? [])))
  const manual = scope === 'choose'
  const live = new Map(tabs.map((t) => [t.id, t.url]))
  const selected = manual
    ? custom.filter((r) => live.get(r.id) === r.url)
    : (scope === 'current' ? (current?.tabs ?? []) : tabs).map(ref)
  const unavailable = manual && selected.length !== custom.length
  const checked = new Set(selected.map((r) => r.id))
  const submit = () => {
    if (unavailable) return
    if (m.kind === 'edit')
      return run({ type: 'edit', id: m.workspace.id, name, style }, () => dialog(null))
    if (m.kind === 'session') return run({ type: 'session', name, refs: selected }, () => dialog(null))
    return run({ type: 'workspace', id: ws?.id, name, style, refs: selected }, () => dialog(null))
  }
  const title = editing
    ? 'Edit workspace'
    : session
      ? 'Save session'
      : ws
        ? ws.tabs.length
          ? 'Replace saved tabs'
          : 'Set up ' + ws.name
        : 'New workspace'
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <h2>{title}</h2>
      <div className="dialog-content">
        <label className="field">
          {session ? 'Session' : 'Workspace'} name
          <input
            required
            autoFocus
            value={name}
            onFocus={(e) => e.target.select()}
            maxLength={60}
            placeholder="Project name"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {!session && (
          <div className="field">
            Workspace style
            <div className="swatches">
              {styles.map((a) => (
                <button
                  type="button"
                  className={'tile ' + a + (style === a ? ' picked' : '')}
                  aria-label={a}
                  aria-pressed={a === style}
                  onClick={() => setStyle(a)}
                  key={a}
                >
                  <Glyph style={a} />
                </button>
              ))}
            </div>
          </div>
        )}
        {!editing && (
          <>
            <div className="field">
              Tabs to save
              <div className="scope">
                {[
                  ['current', 'Current window'],
                  ['all', 'All windows'],
                  ['choose', 'Select tabs'],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    disabled={value === 'current' && !current}
                    className={value === scope ? 'picked' : ''}
                    onClick={() => {
                      if (value === 'choose') select(selected)
                      setScope(value)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {manual && tabs.length > 0 && (
              <div className="picker">
                <button
                  type="button"
                  className="link"
                  onClick={() => select(selected.length ? [] : tabs.map(ref))}
                >
                  {selected.length ? 'Deselect all' : 'Select all'}
                </button>
                {s.windows.map((w, i) => (
                  <div key={w.id}>
                    <div className="eyebrow">
                      <PanelTop size={13} />
                      Window {i + 1}
                    </div>
                    {w.tabs.map((t) => (
                      <label key={t.id} title={t.url}>
                        <input
                          type="checkbox"
                          checked={checked.has(t.id)}
                          onChange={(e) =>
                            select(
                              e.target.checked
                                ? [...custom.filter((r) => r.id !== t.id), ref(t)]
                                : custom.filter((r) => r.id !== t.id),
                            )
                          }
                        />
                        {t.title}
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {unavailable && (
              <div role="alert">
                Some selected tabs closed or changed address. Review the remaining selection.{' '}
                <button type="button" className="link" onClick={() => select(selected)}>
                  Remove unavailable tabs
                </button>
              </div>
            )}
            <p className="note">
              {tabs.length ? (
                <>
                  <b>{count(selected.length)} selected.</b>{' '}
                  {session ? 'Restores each window separately.' : 'Saved as one project window.'}{' '}
                  {ws?.tabs.length ? 'This replaces the previous saved set.' : ''}
                </>
              ) : (
                'Open at least one standard web page to save tabs.'
              )}
              {s.skipped > 0 && (
                <> {count(s.skipped)} excluded. Only standard HTTP and HTTPS pages can be saved.</>
              )}
            </p>
          </>
        )}
      </div>
      <footer>
        <button type="button" className="btn" onClick={() => dialog(null)}>
          Cancel
        </button>
        <button
          type="submit"
          className="btn primary"
          disabled={!name.trim() || (!editing && !selected.length) || unavailable || busy}
        >
          <Check />
          {editing
            ? 'Save changes'
            : session
              ? 'Save session'
              : ws?.tabs.length
                ? 'Replace tabs'
                : 'Save workspace'}
        </button>
      </footer>
    </form>
  )
}

function Content({ modal: m }: { modal: Modal }) {
  const { s, run, dialog, navigate, view, busy } = useUI()
  const cancel = () => dialog(null)
  switch (m.kind) {
    case 'confirm':
      return (
        <>
          <h2>{m.title}</h2>
          <div className="dialog-content">
            <p>{m.body}</p>
          </div>
          <footer>
            <button className="btn" onClick={cancel} autoFocus>
              Cancel
            </button>
            <button
              disabled={busy}
              className="btn destructive"
              onClick={() =>
                run(m.action, () => {
                  cancel()
                  if (
                    (m.action.type === 'deleteWorkspace' && view === m.action.id) ||
                    m.action.type === 'reset'
                  )
                    navigate('overview')
                })
              }
            >
              {m.label}
            </button>
          </footer>
        </>
      )
    case 'backups':
      return <Backups />
    case 'sessionInfo':
      return <SessionDetails session={m.session} />
    case 'append':
      return (
        <>
          <h2>Save to workspace</h2>
          <div className="dialog-content">
            <p>
              Save {count(m.refs.length)}. Existing addresses are skipped and open tabs stay in place.
            </p>
            {s.workspaces.map((w) => (
              <button
                key={w.id}
                disabled={busy}
                className={'quick-row ' + w.style}
                onClick={() => run({ type: 'append', id: w.id, refs: m.refs }, cancel)}
              >
                <div className="tile">
                  <Glyph style={w.style} />
                </div>
                <b>{w.name}</b>
                <small>{count(w.tabs.length)}</small>
                <ChevronRight size={15} />
              </button>
            ))}
            <button className="btn" onClick={() => dialog({ kind: 'workspace', refs: m.refs })}>
              <Plus />
              New workspace
            </button>
          </div>
        </>
      )
    case 'settings':
      return (
        <>
          <h2>Settings</h2>
          <div className="dialog-content">
            <button
              className="setting"
              role="switch"
              aria-checked={s.dark}
              onClick={() => run({ type: 'theme' })}
            >
              <Moon />
              Dark mode
              <span className={'slider' + (s.dark ? ' on' : '')} />
            </button>
            <h3>
              <ShieldCheck />
              Local storage
            </h3>
            <p>
              TabFlow saves titles, full URLs, groups and tab settings on this device when you save a
              workspace or session. No account or cloud sync. URLs can contain private information.
            </p>
            <button className="btn" onClick={() => dialog({ kind: 'backups' })}>
              <HardDrive />
              Local backups
            </button>
            <h3>
              <Monitor />
              Switching projects
            </h3>
            <p>
              Click a card to focus its window or reopen saved tabs. Use “Replace saved tabs” to keep
              later changes. Sessions reopen in new windows. Forms, sign-in state and page history are
              outside the snapshot.
            </p>
            {__DEMO__ && (
              <>
                <h3>
                  <HardDrive />
                  Offline preview
                </h3>
                <p>
                  This preview simulates browser windows with sample data. It cannot see your actual
                  tabs.
                </p>
                <button
                  className="btn"
                  onClick={() =>
                    dialog({
                      kind: 'confirm',
                      title: 'Reset preview?',
                      body: 'All changes to the sample data will be discarded.',
                      action: { type: 'reset' },
                      label: 'Reset preview',
                    })
                  }
                >
                  Reset preview
                </button>
              </>
            )}
            <small>LKNZMZD TabFlow · v1.1.1</small>
          </div>
          <footer>
            <button className="btn primary" onClick={cancel}>
              Done
            </button>
          </footer>
        </>
      )
    default:
      return <SaveForm modal={m} />
  }
}
export function Dialog({ modal, error }: { modal: Modal; error: string }) {
  const { dialog } = useUI()
  const el = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = el.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={el}
      aria-label="TabFlow dialog"
      onCancel={() => dialog(null)}
      onClick={(e) => {
        if (e.target === el.current) dialog(null)
      }}
    >
      <div className="dialog-inner">
        <IconButton title="Close dialog" extra="cross" onClick={() => dialog(null)}>
          <X />
        </IconButton>
        <Content modal={modal} />
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
      </div>
    </dialog>
  )
}
