import { Fragment, internals, setRootRender } from './react-lite.js'

const instances = new Map()
let pathStack = ['0']
let effects = []

function toDom(value) {
  if (value === null || value === undefined || value === false || value === true) return document.createTextNode('')
  if (typeof value === 'string' || typeof value === 'number') return document.createTextNode(String(value))
  if (Array.isArray(value)) {
    const fragment = document.createDocumentFragment()
    value.forEach((child, index) => {
      pathStack.push(String(index))
      fragment.appendChild(toDom(child))
      pathStack.pop()
    })
    return fragment
  }
  const { type, props = {} } = value
  if (type === Fragment) return toDom(props.children || [])
  if (typeof type === 'function') {
    const key = `${pathStack.join('.')}:${type.name || 'Component'}${props.key ? `:${props.key}` : ''}`
    const instance = instances.get(key) || { hooks: [], pendingEffects: [] }
    instances.set(key, instance)
    const previous = internals.currentInstance
    internals.currentInstance = instance
    internals.hookIndex = 0
    instance.pendingEffects = []
    const rendered = type(props)
    internals.currentInstance = previous
    effects.push(...instance.pendingEffects)
    return toDom(rendered)
  }
  const node = document.createElement(type)
  Object.entries(props).forEach(([name, propValue]) => {
    if (name === 'children' || name === 'key') return
    if (name === 'className') node.setAttribute('class', propValue || '')
    else if (name === 'htmlFor') node.setAttribute('for', propValue || '')
    else if (name === 'value') node.value = propValue ?? ''
    else if (name === 'checked') node.checked = Boolean(propValue)
    else if (name.startsWith('on') && typeof propValue === 'function') node.addEventListener(name.slice(2).toLowerCase(), propValue)
    else if (propValue !== false && propValue !== null && propValue !== undefined) node.setAttribute(name, propValue === true ? '' : propValue)
  })
  ;(props.children || []).forEach((child, index) => {
    pathStack.push(String(index))
    node.appendChild(toDom(child))
    pathStack.pop()
  })
  return node
}

function createRoot(container) {
  return {
    render(element) {
      const rerender = () => {
        effects = []
        pathStack = ['0']
        container.replaceChildren(toDom(element))
        const pending = effects
        effects = []
        pending.forEach((effect) => effect())
      }
      setRootRender(rerender)
      rerender()
    },
  }
}

export { createRoot }
