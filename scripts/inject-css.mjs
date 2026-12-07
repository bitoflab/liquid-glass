// Vite's library build moves the CSS into its own file and drops the import.
// Put the import back, so the styles load with the components.
// Usage: node inject-css.mjs <dist/file.js> <file.css>
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const [js, css] = process.argv.slice(2)
const file = resolve(js)
const code = readFileSync(file, 'utf8')
const line = `import './${css}';\n`
if (!code.startsWith(line)) writeFileSync(file, line + code)
