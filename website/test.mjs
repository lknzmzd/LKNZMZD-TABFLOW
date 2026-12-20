import { chromium } from 'playwright'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server = await preview({
  configFile: false,
  root: 'website',
  build: { outDir: 'public' },
  appType: 'mpa',
  preview: { host: '127.0.0.1', port: 0 },
})
let browser
try {
  const url = server.resolvedUrls.local[0]
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  const errors = []
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto(url)
  await page.frameLocator('iframe').locator('.card').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Overflow at ' + width,
    )
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + '/site-' + width + '.png', fullPage: true })
  }
  const download = page.waitForEvent('download')
  await page.getByText('Download for Chrome').click()
  const file = await download
  assert.deepEqual(
    await readFile(await file.path()),
    await readFile('downloads/' + file.suggestedFilename()),
  )
  await page.getByText('How to install').click()
  assert.equal(new URL(page.url()).hash, '#install')
  await page.getByText('Try the demo', { exact: false }).click()
  await page.getByRole('button', { name: 'Switch to Trading' }).click()
  await page.locator('.teal .live').waitFor()
  await page.goto(url)
  await page.frameLocator('iframe').locator('.violet .live').waitFor()
  assert.deepEqual(errors, [])
  console.log('Pages layout, package download, installation link and isolated demo passed.')
} finally {
  await browser?.close()
  await server.close()
}
