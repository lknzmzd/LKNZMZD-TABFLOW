import { queue } from './actions'
import { initial, capture, normalize } from './model'
import type { State, Port, Tab, LiveWindow, Page } from './model'

// Only included in the offline preview and development builds. No access to browser tabs.
function seed(): State {
  const library = initial()
  const items = [
    [
      ['JARVIS – Project overview', 'github.com/lknzmzd/jarvis'],
      ['JARVIS – Design system', 'www.figma.com/design/jarvis'],
      ['API Reference – OpenAI', 'platform.openai.com/docs/api-reference'],
      ['Product roadmap', 'www.notion.so/jarvis-roadmap'],
      ['JARVIS – Design system', 'www.figma.com/design/jarvis'],
      ['Deployments – JARVIS', 'vercel.com/lknzmzd/jarvis/deployments'],
      ['React – Documentation', 'react.dev/learn'],
      ['Sprint planning – Linear', 'linear.app/jarvis/active'],
    ],
    [
      ['Inbox – Work', 'mail.google.com/mail/u/0'],
      ['Team calendar', 'calendar.google.com/calendar'],
      ['Weekly sync notes', 'docs.google.com/document/d/weekly-sync'],
      ['Team files – Google Drive', 'drive.google.com/drive/home'],
      ['Product roadmap', 'www.notion.so/jarvis-roadmap'],
      ['Team discussions – Slack', 'app.slack.com/client/team'],
    ],
    [
      ['BTCUSD chart – TradingView', 'www.tradingview.com/chart/BTCUSD'],
      ['Markets – Yahoo Finance', 'finance.yahoo.com/markets'],
      ['Economic calendar', 'www.investing.com/economic-calendar'],
      ['Trading journal – Google Sheets', 'docs.google.com/spreadsheets/d/journal'],
      ['BTCUSD chart – TradingView', 'www.tradingview.com/chart/BTCUSD'],
    ],
    [
      ['Weekend playlist – Spotify', 'open.spotify.com/collection/tracks'],
      ['Watch later – YouTube', 'www.youtube.com/playlist?list=WL'],
      ['Inspiration – Pinterest', 'www.pinterest.com/ideas'],
      ['Weekend reads – Medium', 'medium.com/'],
    ],
  ]
  const windows: LiveWindow[] = items.map((list, i) => ({
    id: i + 1,
    focused: !i,
    tabs: list.map(([title, url], j) => ({
      id: (i + 1) * 100 + j,
      windowId: i + 1,
      title,
      url: 'https://' + url,
      active: j === 0,
      muted: false,
      pinned: i < 2 && j === 0,
      audible: i === 3 && j === 0,
      last: Date.now() - j * 1200000 - [0, 1500000, 3900000, 5600000][i],
    })),
  }))
  const links: State['links'] = {}
  library.workspaces.forEach((w, i) => {
    w.tabs = normalize(windows[i].tabs)
    w.updated = Date.now() - i * 86400000
    links[w.id] = i + 1
  })
  const sessions = ['Morning setup', 'JARVIS sprint review', 'Market research'].map((name, i) => {
    const wins = [windows.slice(0, 2), windows.slice(0, 1), windows.slice(2, 3)][i]
    return {
      id: 'session-' + i,
      name,
      created: Date.now() - (i * 24 + 2) * 3600000,
      windows: capture(
        wins,
        wins.flatMap((w) => w.tabs),
      ),
    }
  })
  return { ...library, links, sessions, windows, skipped: 0 }
}
const key = 'lknzmzd.tabflow.preview.v1'
function start() {
  // Embedded product previews must never show a visitor's saved demo data.
  if (window.self !== window.top) return seed()
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? seed()
  } catch {
    return seed()
  }
}
let data: State = start()
const commit = () => {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    /* In-memory fallback for sandboxed file previews. */
  }
}
const unique = () => Math.floor(Math.random() * 1e12) + 1000
const live = (t: Page, windowId: number): Tab => ({
  ...t,
  id: unique(),
  windowId,
  audible: false,
  last: Date.now(),
})
function focus(id: number, tabId?: number) {
  for (const w of data.windows) {
    w.focused = w.id === id
    if (w.focused && tabId != null)
      for (const t of w.tabs) {
        t.active = t.id === tabId
        if (t.active) t.last = Date.now()
      }
  }
}
const demo: Port = {
  async load() {
    return structuredClone(data)
  },
  async persist(library) {
    Object.assign(data, library)
    commit()
  },
  async link(links) {
    data.links = links
    commit()
  },
  async create(win) {
    const id = unique()
    data.windows.push({ id, focused: true, tabs: win.tabs.map((t) => live(t, id)) })
    focus(id)
    commit()
    return { id, warnings: 0 }
  },
  async focus(id, tabId) {
    focus(id, tabId)
    commit()
  },
  async open(url) {
    const w = data.windows.find((w) => w.focused) ?? data.windows[0]
    const t = { url, title: new URL(url).hostname, pinned: false, muted: false, active: true }
    if (!w) await demo.create({ tabs: [t], focused: true })
    else {
      const tab = live(t, w.id)
      w.tabs.push(tab)
      focus(w.id, tab.id)
    }
    commit()
  },
  async close(items) {
    for (const w of data.windows) {
      w.tabs = w.tabs.filter((t) => !items.some((i) => i.id === t.id))
      if (w.tabs.length && !w.tabs.some((t) => t.active)) w.tabs[0].active = true
    }
    data.windows = data.windows.filter((w) => w.tabs.length)
    for (const key of Object.keys(data.links))
      if (!data.windows.some((w) => w.id === data.links[key])) delete data.links[key]
    if (data.windows.length && !data.windows.some((w) => w.focused)) data.windows[0].focused = true
    commit()
  },
  async change(tab, what) {
    const w = data.windows.find((w) => w.id === tab.windowId)!
    const t = w.tabs.find((t) => t.id === tab.id)!
    if (what === 'pin') {
      t.pinned = !t.pinned
      w.tabs.sort((a, b) => Number(b.pinned) - Number(a.pinned))
    } else t.muted = !t.muted
    commit()
  },
  async dashboard() {
    location.hash = ''
  },
  async reset() {
    data = seed()
    commit()
  },
}
export const send = queue(demo)
export function watch(_refresh: () => void) {
  return () => {}
}
