import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  args: ['--disable-gpu'],
})
const page = await browser.newPage({ viewport: { width: 1366, height: 840 } })
page.setDefaultTimeout(4500)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const button = (name) => page.getByRole('button', { name, exact: true })
const click = (name) => button(name).first().click()
const modal = page.locator('dialog')
const submit = (name) => modal.getByRole('button', { name, exact: true }).click()
const snap = async (name) => {
  if (process.env.SHOTS) {
    await page.waitForTimeout(300)
    await page.screenshot({ path: resolve(process.env.SHOTS, name + '.png') })
  }
}
const fits = async () =>
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Unexpected horizontal scroll',
  )
async function preview() {
  const network = []
  page.on('request', (req) => {
    if (/^https?:/.test(req.url())) network.push(req.url())
  })
  await page.goto(pathToFileURL(resolve('TabFlow-Preview.html')).toString())
  await page.locator('.card').first().waitFor()
  await fits()
  await snap('desktop')
  await click('Switch to Trading')
  await page.locator('.teal .live').waitFor()
  await click('List view')
  assert.equal(await page.locator('.cards.list .card').count(), 4)
  await click('Grid view')
  await page.getByRole('textbox', { name: 'Search' }).fill('figma')
  assert.equal(await page.locator('.tab-row:not(.table-head)').count(), 2)
  await click('Clear search')
  await click('New workspace')
  await modal.getByRole('textbox').fill('Learning')
  await submit('Select tabs')
  await snap('new-workspace')
  await submit('Deselect all')
  await modal.getByRole('checkbox').first().check()
  await submit('Save workspace')
  await button('Switch to Learning').waitFor()
  await click('Switch to Learning')
  await page.locator('.card.rose .live').waitFor()
  await click('Switch to Learning')
  await page.waitForTimeout(160)
  assert.equal(await page.locator('.tab-row:not(.table-head)').count(), 24)
  await click('Options for Learning')
  await click('View saved tabs')
  await page.locator('.hero').waitFor()
  await click('Overview')
  await click('Save session')
  await modal.getByRole('textbox').fill('Working set')
  await submit('All windows')
  await submit('Save session')
  await modal.waitFor({ state: 'hidden' })
  await page.reload()
  await page.locator('nav button').filter({ hasText: 'Saved sessions' }).click()
  await page.getByText('Working set', { exact: true }).waitFor()
  await snap('sessions')
  await click('Restore')
  await page.getByText('Restored 5 windows', { exact: true }).waitFor()
  await page.locator('nav button').filter({ hasText: 'Duplicates' }).click()
  await snap('duplicates')
  await page.getByRole('button', { name: /^Close selected \(/ }).click()
  await submit('Close selected')
  await modal.waitFor({ state: 'hidden' })
  await page.locator('nav button').filter({ hasText: 'Open tabs' }).click()
  assert.ok((await page.locator('.tab-row:not(.table-head)').count()) < 48)
  await click('Reopen')
  await page.getByText(/^Reopened /).waitFor()
  assert.equal(await page.locator('.tab-row:not(.table-head)').count(), 48)
  await page.locator('nav button').filter({ hasText: 'Saved sessions' }).click()
  await page.getByText('Working set', { exact: true }).click()
  await submit('Deselect all')
  await modal.getByRole('checkbox').nth(1).check()
  await snap('selective')
  await submit('Restore selected')
  await page.getByText('Restored 1 window', { exact: true }).waitFor()
  await page.locator('nav button').filter({ hasText: 'Open tabs' }).click()
  assert.equal(await page.locator('.tab-row:not(.table-head)').count(), 49)
  await click('Local backups')
  const download = page.waitForEvent('download')
  await submit('Export backup')
  const backup = await readFile(await (await download).path(), 'utf8')
  const decoded = JSON.parse(backup)
  assert.equal(decoded.workspaces.length, 5)
  assert.equal(decoded.windows, undefined)
  const upload = async (content) =>
    modal
      .locator('input[type=file]')
      .setInputFiles({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(content) })
  await upload(backup)
  await modal.getByText(/Everything in this backup/).waitFor()
  const old = decoded.workspaces[0].tabs[0].url
  decoded.workspaces[0].tabs[0].url = 'javascript:alert(1)'
  await upload(JSON.stringify(decoded))
  await modal.getByRole('alert').waitFor()
  assert.equal(await button('Import backup').count(), 0)
  decoded.workspaces[0].tabs[0].url = old
  decoded.workspaces[0].name = 'Imported example'
  await upload(JSON.stringify(decoded))
  await button('Import backup').waitFor()
  await snap('backup')
  await submit('Import backup')
  await page.getByText('Imported example', { exact: true }).first().waitFor()
  await click('Filter tabs')
  await click('Pinned')
  await page.getByRole('checkbox').first().check()
  await click('Save to workspace')
  await click('Close dialog')
  await click('Overview')
  await click('Dark mode')
  await page.locator('html.dark').waitFor()
  await snap('night')
  await click('Light mode')
  await page.setViewportSize({ width: 390, height: 840 })
  await page.waitForTimeout(400)
  await fits()
  await snap('phone')
  await click('Navigation')
  await page.locator('aside.show').waitFor()
  await click('Settings')
  await submit('Reset preview')
  await submit('Reset preview')
  await modal.waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.card').count(), 4)
  assert.deepEqual(network, [])
  console.log(
    'Offline preview interaction, persistence, no external traffic, dark and mobile layout passed.',
  )
}
// Run the production JS, service worker message listener and popup against a small Chrome API fixture.
// This is separate from the live unpacked extension test.
async function packed() {
  const root = 'https://tabflow.test/'
  await page.setViewportSize({ width: 1366, height: 840 })
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== new URL(root).origin) return route.abort()
    const file = url.pathname.slice(1)
    if (file === '_favicon/') return route.fulfill({ path: 'dist/icons/32.png' })
    if (file.endsWith('.html')) {
      const html = await readFile('dist/' + file, 'utf8')
      return route.fulfill({
        contentType: 'text/html',
        body: html.replace('<head>', '<head><script type="module" src="./worker.js"></script>'),
      })
    }
    await route.fulfill({ path: 'dist/' + file })
  })
  await page.addInitScript(() => {
    const event = { addListener() {}, removeListener() {} }
    const storage = (name) => ({
      get: async () => JSON.parse(localStorage[name] || '{}'),
      set: async (value) => {
        localStorage[name] = JSON.stringify(value)
      },
    })
    const tab = (id, url, active = false) => ({
      id,
      url,
      title: 'Test page ' + id,
      active,
      pinned: false,
      groupId: -1,
      lastAccessed: id,
    })
    const windows = [
      {
        id: 1,
        focused: true,
        tabs: [
          tab(1, 'https://one.test'),
          tab(2, 'https://two.test'),
          tab(3, 'https://one.test'),
          tab(4, 'chrome://settings'),
        ],
      },
    ]
    let listener
    Object.assign(window.chrome ?? (window.chrome = {}), {
      storage: { onChanged: event, local: storage('library'), session: storage('session') },
      runtime: {
        id: 'local',
        getURL: (path) => location.origin + '/' + path.replace(/^\//, ''),
        onMessage: {
          addListener: (fn) => {
            listener = fn
          },
        },
        sendMessage: (action) =>
          new Promise((resolve) => listener(action, { id: 'local', url: location.href }, resolve)),
      },
      tabGroups: { query: async () => [], onUpdated: event },
      tabs: {
        onActivated: event,
        onCreated: event,
        onRemoved: event,
        onUpdated: event,
        onMoved: event,
        onAttached: event,
        onDetached: event,
        query: async ({ windowId }) => windows.find((w) => w.id === windowId).tabs,
        update: async (id, change) =>
          Object.assign(
            windows.flatMap((w) => w.tabs).find((t) => t.id === id),
            change,
          ),
        remove: async (ids) =>
          windows.forEach((w) => {
            w.tabs = w.tabs.filter((t) => !ids.includes(t.id))
          }),
      },
      windows: {
        getAll: async () => windows,
        onFocusChanged: event,
        get: async (id) => windows.find((w) => w.id === id),
        update: async (id, options) =>
          Object.assign(
            windows.find((w) => w.id === id),
            options,
          ),
        create: async ({ url }) => {
          const id = windows.length + 1,
            w = { id, tabs: url.map((link, i) => tab(100 * id + i, link)), focused: true }
          windows.push(w)
          return w
        },
      },
    })
  })
  await page.goto(root + 'index.html')
  await page.locator('.card').first().waitFor()
  assert.equal(await page.locator('.tab-row:not(.table-head)').count(), 3)
  await snap('installed')
  await click('Set up JARVIS')
  await submit('Save workspace')
  await click('Switch to JARVIS')
  await page.getByText('Switched to JARVIS', { exact: true }).waitFor()
  await click('Pin tab')
  await button('Unpin tab').first().waitFor()
  await click('Save session')
  await modal.getByRole('textbox').fill('Example')
  await submit('Save session')
  await page.locator('nav button').filter({ hasText: 'Saved sessions' }).click()
  await click('Restore')
  await page.getByText('Restored 1 window', { exact: true }).waitFor()
  await click('Overview')
  assert.equal(await page.locator('.tab-row:not(.table-head)').count(), 6)
  // A tab can close or navigate while the user is choosing pages to save.
  await click('Save session')
  await submit('Select tabs')
  await page.evaluate(async () => {
    await chrome.tabs.remove([2])
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await modal.getByText('Test page 2', { exact: true }).waitFor({ state: 'detached' })
  assert.equal(await modal.getByRole('checkbox', { checked: true }).count(), 5)
  assert.ok(await modal.getByRole('button', { name: 'Save session' }).isDisabled())
  await submit('Remove unavailable tabs')
  await modal.getByText('5 tabs selected.', { exact: true }).waitFor()
  await submit('Save session')
  await modal.waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 368, height: 560 })
  await page.goto(root + 'popup.html')
  await page.locator('.quick-row').first().waitFor()
  await fits()
  await snap('popup')
  await click('Save session')
  await modal.getByRole('textbox').fill('Quick snapshot')
  await submit('Save session')
  await modal.waitFor({ state: 'hidden' })
  await page.locator('.quick-row').filter({ hasText: 'Personal' }).click()
  await snap('popup-setup')
  await submit('Save workspace')
  await modal.waitFor({ state: 'hidden' })
  console.log('Packaged dashboard, popup, storage and worker messages passed with Chrome API fixtures.')
}
try {
  await preview()
  await packed()
  assert.deepEqual(errors, [])
} catch (e) {
  console.log((await page.locator('body').innerText()).slice(0, 600), errors)
  await snap('failure')
  throw e
} finally {
  await browser.close()
}
