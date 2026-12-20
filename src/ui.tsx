import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AlertCircle, Check, ChevronDown, Ellipsis, Layers3, X } from 'lucide-react'
import type { State, Intent, Reference, Workspace, Session } from './model'
import { count, host } from './model'
import { Fav, Glyph } from './art'

export type Modal =
  | { kind: 'workspace'; workspace?: Workspace; refs?: Reference[] }
  | { kind: 'session'; refs?: Reference[] }
  | { kind: 'edit'; workspace: Workspace }
  | { kind: 'append'; refs: Reference[] }
  | { kind: 'sessionInfo'; session: Session }
  | { kind: 'settings' }
  | { kind: 'backups' }
  | { kind: 'confirm'; title: string; body: string; action: Intent; label: string }
export type UI = {
  s: State
  view: string
  query: string
  popup: boolean
  busy: boolean
  navigate: (view: string) => void
  dialog: (m: Modal | null) => void
  run: (action: Intent, after?: () => void) => Promise<void>
  switchTo: (ws: Workspace) => void
}
export const Context = createContext<UI>(null!)
export const useUI = () => useContext(Context)
export function IconButton({
  title,
  children,
  onClick,
  active = false,
  extra = '',
}: {
  title: string
  children: ReactNode
  onClick: () => void
  active?: boolean
  extra?: string
}) {
  return (
    <button
      type="button"
      className={'icon ' + extra + (active ? ' chosen' : '')}
      onClick={onClick}
      aria-label={title}
      title={title}
    >
      {children}
    </button>
  )
}
export function Menu({
  children,
  label,
  title = 'More options',
  selected = false,
}: {
  children: ReactNode
  label?: ReactNode
  title?: string
  selected?: boolean
}) {
  const [pos, setPos] = useState<{ top?: number; bottom?: number; right: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!pos) return
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) setPos(null)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setPos(null)
    }
    const close = () => setPos(null)
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', close)
    document.addEventListener('scroll', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', close)
      document.removeEventListener('scroll', outside, true)
    }
  }, [pos])
  return (
    <div ref={root} className="menu">
      <button
        className={(label ? 'btn small' : 'icon') + (selected ? ' chosen' : '')}
        aria-label={title}
        title={title}
        aria-expanded={!!pos}
        type="button"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setPos(
            pos
              ? null
              : {
                  right: Math.max(8, Math.min(innerWidth - 222, innerWidth - r.right)),
                  ...(innerHeight - r.bottom < 240 && r.top > 260
                    ? { bottom: innerHeight - r.top + 5 }
                    : { top: r.bottom + 5 }),
                },
          )
        }}
      >
        {label ?? <Ellipsis size={18} />}
      </button>
      {pos && (
        <div className="menu-items" style={pos} onClick={() => setPos(null)}>
          {children}
        </div>
      )}
    </div>
  )
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Layers3 size={27} />
      <h3>{title}</h3>
      {children}
    </div>
  )
}
export function Stack({ tabs, max = 4 }: { tabs: { url: string }[]; max?: number }) {
  return (
    <div className="stack">
      {tabs.slice(0, max).map((t, i) => (
        <div key={i}>
          <Fav url={t.url} size={16} />
        </div>
      ))}
      {tabs.length > max && <span>+{tabs.length - max}</span>}
    </div>
  )
}
export function Project({ ws }: { ws?: Workspace }) {
  return ws ? (
    <span className={'tag ' + ws.style}>
      <Glyph style={ws.style} size={14} />
      {ws.name}
    </span>
  ) : (
    <span className="muted">Unassigned</span>
  )
}
export function PageName({ page }: { page: { title: string; url: string } }) {
  return (
    <>
      <Fav url={page.url} />
      <div className="tabname">
        <strong>{page.title}</strong>
        <small>{host(page.url)}</small>
      </div>
    </>
  )
}
export function Select({
  value,
  onChange,
  options,
  title,
}: {
  value: string
  onChange: (s: string) => void
  options: string[][]
  title: string
}) {
  return (
    <label className="select btn small">
      <span>{options.find(([k]) => k === value)?.[1]}</span>
      <ChevronDown size={15} />
      <select aria-label={title} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Notice({
  error,
  text,
  close,
  reopen,
}: {
  error: boolean
  text: string
  close: () => void
  reopen?: () => void
}) {
  return (
    <div className={'toast' + (error ? ' fail' : '')} role={error ? 'alert' : 'status'}>
      {error ? <AlertCircle size={17} /> : <Check size={17} />}
      {text}
      {reopen && (
        <button className="reopen" onClick={reopen} title="Reopen closed pages in new windows">
          Reopen
        </button>
      )}
      <IconButton title="Dismiss" onClick={close}>
        <X size={15} />
      </IconButton>
    </div>
  )
}
export const date = (n: number) =>
  new Date(n).toLocaleString('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
export const sessionSize = (session: Session) =>
  count(session.windows.reduce((a, w) => a + w.tabs.length, 0)) +
  ' · ' +
  count(session.windows.length, 'window')
