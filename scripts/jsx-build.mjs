import { readFileSync, writeFileSync } from 'node:fs'
const [input, output] = process.argv.slice(2)
let source = readFileSync(input, 'utf8')
source = source.replace(/<React\.StrictMode>([\s\S]*?)<\/React\.StrictMode>/g, '<StrictMode>$1</StrictMode>')
source = source.replace("import React from './react-lite.js'", "import React, { StrictMode } from './react-lite.js'")
source = transformJSX(source)
writeFileSync(output, source)

function transformJSX(code) {
  let result = ''
  let i = 0
  while (i < code.length) {
    if (code[i] === '<' && isTagStart(code[i + 1])) {
      const parsed = parseElement(code, i)
      result += parsed.code
      i = parsed.end
    } else {
      result += code[i++]
    }
  }
  return result
}
function isTagStart(ch) { return /[A-Za-z]/.test(ch || '') }
function skipWs(s, i) { while (/\s/.test(s[i] || '')) i++; return i }
function readName(s, i) { const start = i; while (/[A-Za-z0-9_.$:-]/.test(s[i] || '')) i++; return [s.slice(start, i), i] }
function readBalanced(s, i, open, close) { let depth = 0, quote = '', start = i; for (; i < s.length; i++) { const ch = s[i], prev = s[i - 1]; if (quote) { if (ch === quote && prev !== '\\') quote = ''; continue } if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue } if (ch === open) depth++; if (ch === close && --depth === 0) return [s.slice(start + 1, i), i + 1] } throw new Error('Unbalanced JSX expression') }
function parseElement(s, i) {
  i++
  let [name, pos] = readName(s, i); i = pos
  const props = []
  let selfClosing = false
  while (i < s.length) {
    i = skipWs(s, i)
    if (s.startsWith('/>', i)) { selfClosing = true; i += 2; break }
    if (s[i] === '>') { i++; break }
    let [propName, afterName] = readName(s, i); i = skipWs(s, afterName)
    if (s[i] !== '=') { props.push(`${propName}: true`); continue }
    i = skipWs(s, i + 1)
    if (s[i] === '"' || s[i] === "'") { const quote = s[i++]; const start = i; while (s[i] !== quote) i++; props.push(`${propName}: ${JSON.stringify(s.slice(start, i))}`); i++ }
    else if (s[i] === '{') { const [expr, next] = readBalanced(s, i, '{', '}'); props.push(`${propName}: ${expr}`); i = next }
  }
  const children = []
  if (!selfClosing) {
    let text = ''
    while (i < s.length) {
      if (s.startsWith(`</${name}>`, i)) { if (text.trim()) children.push(JSON.stringify(text.replace(/\s+/g, ' '))); i += name.length + 3; break }
      if (s[i] === '<' && isTagStart(s[i + 1])) { if (text.trim()) children.push(JSON.stringify(text.replace(/\s+/g, ' '))); text = ''; const child = parseElement(s, i); children.push(child.code); i = child.end; continue }
      if (s[i] === '{') { if (text.trim()) children.push(JSON.stringify(text.replace(/\s+/g, ' '))); text = ''; const [expr, next] = readBalanced(s, i, '{', '}'); children.push(transformJSX(expr)); i = next; continue }
      text += s[i++]
    }
  }
  const type = /^[a-z]/.test(name) ? JSON.stringify(name) : name
  return { code: `React.createElement(${type}, {${props.join(',')}}, ${children.join(',')})`, end: i }
}
