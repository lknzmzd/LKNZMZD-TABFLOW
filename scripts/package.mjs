import { readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync, unzipSync } from 'fflate'
import assert from 'node:assert/strict'
import { relative, join, sep } from 'node:path'

const files = Object.create(null)
const time = new Date(2020, 0, 1, 0, 0, 0)
function collect(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) collect(path)
    else {
      assert(entry.isFile(), 'Only regular files can be packaged')
      const name = relative('dist', path).split(sep).join('/')
      assert(
        /^(?:(?:index|popup)\.html|worker\.js|manifest\.json|THIRD-PARTY-NOTICES\.txt|assets\/[\w.-]+\.(?:css|js|woff2)|icons\/(?:\d+\.png|mark\.svg))$/.test(
          name,
        ),
        'Unexpected build file ' + name,
      )
      files[name] = new Uint8Array(readFileSync(path))
    }
  }
}
collect('dist')
const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'))
assert.equal(manifest.version, JSON.parse(readFileSync('package.json', 'utf8')).version)
assert.equal(manifest.manifest_version, 3)
assert.deepEqual(manifest.permissions, ['tabs', 'tabGroups', 'storage', 'favicon'])
assert(!manifest.host_permissions && !manifest.content_scripts)
for (const name of [
  'index.html',
  manifest.action.default_popup,
  manifest.background.service_worker,
  ...Object.values(manifest.icons),
])
  assert(files[name]?.length, name)
for (const name of ['index.html', 'popup.html']) {
  for (const [, asset] of readFileSync('dist/' + name, 'utf8').matchAll(/(?:src|href)="\.\/([^"]+)"/g))
    assert(files[asset]?.length, asset)
}
for (const [name, bytes] of Object.entries(files)) {
  if (name.endsWith('.js'))
    assert(!Buffer.from(bytes).includes('lknzmzd.tabflow.preview'), 'Demo data in production')
}
const zipped = zipSync(files, { level: 9, mtime: time })
assert.deepEqual(unzipSync(zipped), files)
mkdirSync('downloads', { recursive: true })
const name = 'TabFlow-' + manifest.version + '-Chrome.zip'
const digest = createHash('sha256').update(zipped).digest('hex')
writeFileSync('downloads/' + name, zipped)
writeFileSync('downloads/' + name + '.sha256', digest + '  ' + name + '\n')
console.log(
  'Verified ' + Object.keys(files).length + ' packaged files in ' + name + ' with SHA-256 ' + digest,
)
