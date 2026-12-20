import { Eye, History, RotateCcw, Save, Trash2 } from 'lucide-react'
import { matches } from './model'
import { date, Empty, Menu, sessionSize, Stack, useUI } from './ui'

export function Sessions() {
  const { s, dialog, run, query } = useUI()
  const sessions = s.sessions.filter((session) =>
    matches(
      query,
      session.name,
      ...session.windows.flatMap((w) => w.tabs.flatMap((t) => [t.title, t.url])),
    ),
  )
  return (
    <section>
      <div className="section-head">
        <h2>
          Saved sessions <span className="counter">{sessions.length}</span>
        </h2>
      </div>
      {!sessions.length ? (
        <Empty title={query ? 'No matching sessions' : 'Return to your open windows later'}>
          <button className="btn" onClick={() => dialog({ kind: 'session' })}>
            <Save />
            Save session
          </button>
        </Empty>
      ) : (
        <div className="panel">
          {sessions.map((session) => (
            <div className="simple-row session" key={session.id}>
              <button className="page-link" onClick={() => dialog({ kind: 'sessionInfo', session })}>
                <span className="tile">
                  <History size={19} />
                </span>
                <div className="tabname">
                  <strong>{session.name}</strong>
                  <small>
                    {date(session.created)} · {sessionSize(session)}
                  </small>
                </div>
              </button>
              <Stack tabs={session.windows.flatMap((w) => w.tabs)} />
              <button
                className="btn small"
                title="Restore in new windows"
                onClick={() => run({ type: 'restore', id: session.id })}
              >
                <RotateCcw size={15} />
                Restore
              </button>
              <Menu title="Session options">
                <button onClick={() => dialog({ kind: 'sessionInfo', session })}>
                  <Eye />
                  View saved tabs
                </button>
                <button
                  className="danger"
                  onClick={() =>
                    dialog({
                      kind: 'confirm',
                      title: 'Delete this session?',
                      body:
                        'The snapshot “' +
                        session.name +
                        '” will be deleted from this device. Open windows stay intact.',
                      action: { type: 'deleteSession', id: session.id },
                      label: 'Delete session',
                    })
                  }
                >
                  <Trash2 />
                  Delete session
                </button>
              </Menu>
            </div>
          ))}
        </div>
      )}
      {!!sessions.length && (
        <p className="footnote">
          Restore opens a new window for each saved window and leaves your current tabs open.
        </p>
      )}
    </section>
  )
}
