import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { once } from 'node:events'

// Launch only a disposable profile. Use loopback pages with no network dependencies.
const path = resolve('dist')
const server = createServer((req, res) => {
  res.setHeader('content-type', 'text/html')
  res.end('<!doctype html><title>Local fixture ' + (req.url === '/a' ? 'A' : 'B') + '</title>')
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const host = 'http://127.0.0.1:' + server.address().port
let ctx
try {
  ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--disable-extensions-except=' + path, '--load-extension=' + path],
  })
  const worker =
    ctx.serviceWorkers()[0] ||
    (await ctx.waitForEvent('serviceworker', { timeout: 8000 }).catch(() => null))
  if (!worker)
    throw Error(
      'The extension worker was unavailable. Run with full Playwright Chromium, not headless shell.',
    )
  const base = 'chrome-extension://' + new URL(worker.url()).hostname + '/'
  const first = ctx.pages()[0] || (await ctx.newPage())
  await first.goto(host + '/a')
  const second = await ctx.newPage()
  await second.goto(host + '/a')
  const dashboard = await ctx.newPage()
  dashboard.setDefaultTimeout(5000)
  await dashboard.goto(base + 'index.html')
  await dashboard.locator('.tab-row:not(.table-head)').nth(1).waitFor()
  const cmd = async (action) => {
    const result = await dashboard.evaluate((input) => chrome.runtime.sendMessage(input), action)
    if (result.error) throw Error(result.error)
    return result.state
  }
  const fixture = await dashboard.evaluate(async (host) => {
    const saved = await chrome.tabs.query({})
    const [a, b] = saved.filter((t) => t.url === host + '/a')
    await chrome.tabs.update(a.id, { pinned: true })
    const gid = await chrome.tabs.group({ tabIds: [b.id] })
    await chrome.tabGroups.update(gid, { title: 'Test group', color: 'blue' })
    await chrome.windows.create({ url: host + '/b', focused: false })
    return a.id
  }, host)
  await dashboard.waitForFunction(
    async (host) => (await chrome.tabs.query({})).some((t) => t.url === host + '/b'),
    host,
  )
  const before = await cmd({ type: 'read' })
  assert.equal(before.windows.length, 2)
  const refs = before.windows.flatMap((w) => w.tabs.map(({ id, url }) => ({ id, url })))
  const saved = await cmd({ type: 'session', name: 'Smoke test', refs })
  const project = await cmd({
    type: 'workspace',
    name: 'Test project',
    style: 'blue',
    refs: refs.filter((t) => t.id === fixture),
  })
  const id = project.workspaces.at(-1).id
  // Round-trip the actual stored library through the dashboard and worker.
  const backup = await dashboard.evaluate(async () => {
    const { library } = await chrome.storage.local.get('library')
    return JSON.stringify({
      format: 'lknzmzd.tabflow',
      version: 1,
      workspaces: library.workspaces,
      sessions: library.sessions,
    })
  })
  const merged = await cmd({ type: 'import', text: backup })
  assert.equal(merged.workspaces.length, project.workspaces.length)
  assert.equal(merged.sessions.length, saved.sessions.length)
  await cmd({ type: 'switch', id })
  const switched = await cmd({ type: 'switch', id })
  assert.equal(switched.windows.length, 3, 'repeated switch must not duplicate a window')
  const restored = await cmd({ type: 'restore', id: saved.sessions[0].id })
  assert.equal(restored.windows.length, 5)
  const copies = restored.windows.filter((w) => !switched.windows.some((old) => old.id === w.id))
  const pair = copies.find((w) => w.tabs.length === 2)
  assert.ok(pair.tabs[0].pinned)
  assert.equal(pair.tabs[1].group.title, 'Test group')
  const popup = await ctx.newPage()
  await popup.goto(base + 'popup.html')
  await popup.getByText('Test project', { exact: true }).waitFor({ timeout: 5000 })
  console.log('Unpacked extension smoke test passed in an isolated Chromium profile.')
} finally {
  await ctx?.close()
  server.close()
}
