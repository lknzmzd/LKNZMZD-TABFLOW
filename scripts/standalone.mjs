import { readFile, writeFile } from 'node:fs/promises'
const read = (path) => readFile('preview/' + path, 'utf8')
let source = await read('index.html')
const css = await read(source.match(/href="\.\/([^"]+.css)"/)[1])
const js = await read('app.js')
source = source
  .replace(/<link rel="icon"[^>]+>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(/<script [^>]+><\/script>/, '')
  .replace(
    '</body>',
    () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script></body>',
  )
if (/<(script|link) [^>]*(src|href)=/.test(source)) throw Error('External assets in preview')
const licenses = await readFile('public/THIRD-PARTY-NOTICES.txt', 'utf8')
source = source.replace('</html>', () => '<!--\n' + licenses.replaceAll('--', '- -') + '\n--></html>')
await writeFile('TabFlow-Preview.html', source)
