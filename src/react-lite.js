let rootRender = null
const Fragment = Symbol('Fragment')
const StrictMode = ({ children }) => children
const internals = { currentInstance: null, hookIndex: 0 }
if (typeof window !== 'undefined') window.__reactLiteInternals = internals

function areDepsEqual(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
}

function createElement(type, props, ...children) {
  return { type, props: { ...(props || {}), children: children.flat(Infinity).filter((child) => child !== false && child !== true && child !== null && child !== undefined) } }
}

function scheduleRender() {
  queueMicrotask(() => rootRender?.())
}

function useState(initialValue) {
  const instance = internals.currentInstance
  const index = internals.hookIndex++
  if (!(index in instance.hooks)) instance.hooks[index] = typeof initialValue === 'function' ? initialValue() : initialValue
  const setValue = (nextValue) => {
    const resolved = typeof nextValue === 'function' ? nextValue(instance.hooks[index]) : nextValue
    if (!Object.is(resolved, instance.hooks[index])) {
      instance.hooks[index] = resolved
      scheduleRender()
    }
  }
  return [instance.hooks[index], setValue]
}

function useMemo(factory, deps) {
  const instance = internals.currentInstance
  const index = internals.hookIndex++
  const cached = instance.hooks[index]
  if (!cached || !areDepsEqual(cached.deps, deps)) {
    instance.hooks[index] = { value: factory(), deps }
  }
  return instance.hooks[index].value
}

function useEffect(effect, deps) {
  const instance = internals.currentInstance
  const index = internals.hookIndex++
  const cached = instance.hooks[index]
  if (!cached || !areDepsEqual(cached.deps, deps)) {
    instance.pendingEffects.push(() => {
      if (cached?.cleanup) cached.cleanup()
      const cleanup = effect()
      instance.hooks[index] = { deps, cleanup }
    })
  }
}

function setRootRender(fn) {
  rootRender = fn
}

export { Fragment, StrictMode, createElement, useEffect, useMemo, useState, setRootRender, internals }
export default { Fragment, StrictMode, createElement, useEffect, useMemo, useState }
