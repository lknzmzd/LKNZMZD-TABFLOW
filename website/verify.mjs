import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { unzipSync, strFromU8 } from 'fflate'
import { build } from 'vite'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (file) => readFileSync(file, 'utf8')
const { version } = JSON.parse(read('package.json'))
const manifest = JSON.parse(read('public/manifest.json'))
assert.equal(manifest.version, version)
const name = 'TabFlow-' + version + '-Chrome.zip'
const zip = readFileSync('downloads/' + name)
const checksum = createHash('sha256').update(zip).digest('hex')
assert.equal(
  read('downloads/' + name + '.sha256').trim(),
  checksum + '  ' + name,
  'Invalid Chrome ZIP checksum',
)
const files = unzipSync(zip)
assert.deepEqual(JSON.parse(strFromU8(files['manifest.json'])), manifest)
for (const path of ['index.html', manifest.action.default_popup, manifest.background.service_worker]) {
  assert(files[path]?.length, 'Missing extension file ' + path)
}

// Publish only the website, sample app and verified download. The regular dist/ build
// uses chrome.runtime, which is unavailable on an ordinary HTTPS origin.
const out = 'website/public'
rmSync(out, { recursive: true, force: true })
mkdirSync(out + '/downloads', { recursive: true })
await build({ mode: 'demo', build: { outDir: out + '/demo' } })
mkdirSync(out + '/demo/icons', { recursive: true })
copyFileSync('public/icons/48.png', out + '/demo/icons/48.png')
copyFileSync('public/icons/mark.svg', out + '/mark.svg')
copyFileSync('public/THIRD-PARTY-NOTICES.txt', out + '/THIRD-PARTY-NOTICES.txt')
copyFileSync(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  out + '/inter.woff2',
)
for (const path of [name, name + '.sha256']) {
  copyFileSync('downloads/' + path, out + '/downloads/' + path)
}
copyFileSync('website/site.css', out + '/site.css')
const html = read('website/index.html')
  .replaceAll('{{version}}', version)
  .replaceAll('{{zip}}', name)
  .replaceAll('{{chrome}}', manifest.minimum_chrome_version)
assert(!html.includes('{{'), 'Missing site template value')
writeFileSync(out + '/index.html', html)
writeFileSync(out + '/robots.txt', "User-agent: *\nAllow: /\nSitemap: https://tabflow.lknzmzd.com/sitemap.xml\n")
writeFileSync(out + '/sitemap.xml', "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>https://tabflow.lknzmzd.com/</loc></url>\n</urlset>\n")
const app = read(out + '/demo/app.js')
assert(
  app.includes('lknzmzd.tabflow.preview') && !app.includes('chrome.runtime.sendMessage'),
  'Expected the simulated browser',
)
for (const dir of [out, out + '/demo']) {
  for (const [, path] of read(dir + '/index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) {
    const file = dir + '/' + path + (path.endsWith('/') ? 'index.html' : '')
    assert(readFileSync(file).length, 'Empty asset ' + path)
  }
}
console.log('Verified TabFlow ' + version + ' website, demo and Chrome download in ' + out)
