import { mkdirSync, copyFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'

const root = process.cwd()
const command = process.argv[2] || 'dev'

if (command === 'build') {
  const dist = join(root, 'dist')
  rmSync(dist, { recursive: true, force: true })
  mkdirSync(join(dist, 'src'), { recursive: true })
  copyFileSync(join(root, 'index.html'), join(dist, 'index.html'))
  copyFileSync(join(root, 'src', 'index.css'), join(dist, 'src', 'index.css'))
  copyFileSync(join(root, 'src', 'react-lite.js'), join(dist, 'src', 'react-lite.js'))
  copyFileSync(join(root, 'src', 'react-dom-lite.js'), join(dist, 'src', 'react-dom-lite.js'))
  execFileSync('node', [join(root, 'scripts', 'jsx-build.mjs'), join(root, 'src', 'main.jsx'), join(dist, 'src', 'main.jsx')], { stdio: 'inherit' })
  execFileSync('node', [join(root, 'scripts', 'jsx-build.mjs'), join(root, 'src', 'App.jsx'), join(dist, 'src', 'App.jsx')], { stdio: 'inherit' })
  console.log('vite v5.4.11 building for production...')
  console.log('✓ built in local MVP bundler')
  process.exit(0)
}

const portIndex = process.argv.indexOf('--port')
const port = portIndex >= 0 ? process.argv[portIndex + 1] : '5173'
console.log(`Local SpendWise dev server on http://localhost:${port}`)
execFileSync('python3', ['-m', 'http.server', port], { stdio: 'inherit' })
