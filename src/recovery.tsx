import { useRef, useState } from 'react'
import { Download, Upload, Check, RotateCcw, PanelTop, HardDrive } from 'lucide-react'
import { count } from './model'
import type { Session } from './model'
import { maxBackup, exportBackup, parseBackup, mergeBackup } from './backup'
import { useUI, PageName, date, sessionSize } from './ui'

type Pending = { text: string; workspaces: number; sessions: number }
export function Backups() {
  const { s, run, dialog, busy } = useUI()
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Pending>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const [done, setDone] = useState(false)

  function download() {
    setError('')
    const data = new Blob([exportBackup(s)], { type: 'application/json' })
    const url = URL.createObjectURL(data)
    const link = document.createElement('a')
    link.href = url
    link.download = 'TabFlow-' + new Date().toISOString().slice(0, 10) + '.backup.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    setDone(true)
  }
  async function review(input: File) {
    setError('')
    setPending(undefined)
    setReading(true)
    setDone(false)
    try {
      if (input.size > maxBackup) throw Error('Choose a TabFlow backup of 12 MB or less.')
      const text = await input.text()
      const plan = mergeBackup(s, parseBackup(text))
      setPending({ text, workspaces: plan.spacesAdded, sessions: plan.sessionsAdded })
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Cannot read this file.')
    } finally {
      setReading(false)
    }
  }
  const additions = pending && pending.workspaces + pending.sessions > 0
  return (
    <>
      <h2>Local backups</h2>
      <div className="dialog-content">
        <div className="backup-summary">
          <HardDrive size={19} />
          <b>
            {count(s.workspaces.length, 'workspace')} · {count(s.sessions.length, 'session')}
          </b>
        </div>
        <p>
          Save your workspaces and sessions to a JSON file. Your open tabs are included only if you saved
          them in a workspace or session.
        </p>
        <p className="privacy-note">
          The file contains full URLs and page titles in plain text. Keep it private and import only
          files you trust.
        </p>
        <div className="buttons backup-actions">
          <button className="btn" onClick={download} disabled={reading || busy}>
            <Download />
            Export backup
          </button>
          <button className="btn" onClick={() => file.current?.click()} disabled={reading || busy}>
            <Upload />
            {reading ? 'Reading…' : 'Choose backup'}
          </button>
          <input
            ref={file}
            hidden
            type="file"
            aria-label="Backup file"
            accept="application/json,.json"
            onChange={(event) => {
              const input = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (input) void review(input)
            }}
          />
        </div>
        {done && <p role="status">Backup download requested.</p>}
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {pending &&
          (additions ? (
            <div className="backup-plan">
              <h3>Ready to import</h3>
              <p>
                {count(pending.workspaces, 'workspace')} and {count(pending.sessions, 'session')} will be
                added. Existing entries stay intact. Matching names get a number when needed. No websites
                will open.
              </p>
            </div>
          ) : (
            <p role="status">Everything in this backup is already saved.</p>
          ))}
      </div>
      <footer>
        <button className="btn" onClick={() => dialog(null)}>
          {additions ? 'Cancel' : 'Done'}
        </button>
        {pending && additions && (
          <button
            className="btn primary"
            disabled={busy || reading}
            onClick={() => run({ type: 'import', text: pending.text }, () => dialog(null))}
          >
            <Check />
            Import backup
          </button>
        )}
      </footer>
    </>
  )
}

export function SessionDetails({ session }: { session: Session }) {
  const { run, dialog, busy } = useUI()
  const all = session.windows.map((w) => w.tabs.map((_, j) => j))
  const [selected, setSelected] = useState<number[][]>(all)
  const n = selected.reduce((sum, w) => sum + w.length, 0)
  const total = all.reduce((sum, w) => sum + w.length, 0)
  const update = (i: number, items: number[]) =>
    setSelected((current) => current.map((r, k) => (k === i ? items : r)))
  return (
    <>
      <h2>{session.name}</h2>
      <div className="dialog-content">
        <p>
          {date(session.created)} · {sessionSize(session)}
        </p>
        <div className="session-selection">
          <b>{count(n)} selected</b>
          <button className="link" onClick={() => setSelected(n === total ? all.map(() => []) : all)}>
            {n === total ? 'Deselect all' : 'Select all'}
          </button>
        </div>
        {session.windows.map((w, i) => (
          <div key={i}>
            <label className="eyebrow window-check">
              <input
                type="checkbox"
                aria-label={'Select window ' + (i + 1)}
                checked={selected[i].length === w.tabs.length}
                ref={(el) => {
                  if (el) el.indeterminate = selected[i].length > 0 && selected[i].length < w.tabs.length
                }}
                onChange={(e) => update(i, e.target.checked ? all[i] : [])}
              />
              <PanelTop size={14} /> Window {i + 1}
            </label>
            {w.tabs.map((t, j) => (
              <div key={j} className="saved-page">
                <input
                  type="checkbox"
                  aria-label={'Select ' + t.title}
                  checked={selected[i].includes(j)}
                  onChange={(e) =>
                    update(
                      i,
                      e.target.checked ? [...selected[i], j] : selected[i].filter((k) => k !== j),
                    )
                  }
                />
                <button
                  className="page-link saved-link"
                  title={'Open ' + t.url}
                  onClick={() => run({ type: 'open', url: t.url })}
                >
                  <PageName page={t} />
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
      <footer>
        <button className="btn" onClick={() => dialog(null)}>
          Close
        </button>
        <button
          className="btn primary"
          disabled={busy || !n}
          onClick={() =>
            run({ type: 'restore', id: session.id, selection: selected }, () => dialog(null))
          }
        >
          <RotateCcw />
          {n === total ? 'Restore session' : 'Restore selected'}
        </button>
      </footer>
    </>
  )
}
