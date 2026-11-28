// Targets the composer's ModelSelect.tsx and MenuGroup.tsx semantic markup.
window.__ModuleLoader__.load({
  id: 'dsh-provider-folding',
  factory: () => ({name: 'dsh-provider-folding', apply(ctx) { ctx.effect(install) }}),
})

function install() {
  const listSelector = '[role="group"][id$="-menu"] [role="menu"][id$="-models"]'
  const heading = '[data-menu-group-heading]'
  const option = 'button[role="menuitemradio"]'
  const key = 'dsh.provider-folding.v1'
  const choices = new Map()
  try {
    const entries = JSON.parse(localStorage.getItem(key))
    if (Array.isArray(entries)) for (const pair of entries) {
      if (Array.isArray(pair) && typeof pair[0] === 'string' && typeof pair[1] === 'boolean') choices.set(...pair.slice(0, 2))
    }
  } catch { /* Storage may be unavailable. Choices remain valid in memory. */ }
  const style = document.createElement('style')
  style.textContent =     '[data-provider-fold="closed"] > button[role="menuitemradio"]{display:none!important}' +
    '[data-provider-fold] > [data-menu-group-heading]{cursor:pointer;pointer-events:auto}' +
    '[data-provider-fold] > [data-menu-group-heading]::before{content:"▸";display:inline-block;margin-inline-end:.45em}' +
    '[data-provider-fold="open"] > [data-menu-group-heading]::before{transform:rotate(90deg)}'
  document.head.append(style)
  const abort = new AbortController()
  const listener = {capture: true, signal: abort.signal}
  const provider = group => group.querySelector(option + ' [data-provider-id][data-model-id]')?.dataset.providerId
  const searchOf = list => list.closest('[role="group"][id$="-menu"]').querySelector('input[role="searchbox"]')
  function render(list) {
    const searching = !!searchOf(list)?.value.trim()
    for (const group of list.querySelectorAll(':scope > [data-menu-group]')) {
      const id = provider(group), title = group.querySelector(heading)
      if (!id || !title) continue
      const expanded = searching || (choices.get(id) ?? !!group.querySelector(option + '[aria-checked="true"]'))
      group.dataset.providerFold = expanded ? 'open' : 'closed'
      title.setAttribute('role', 'button')
      title.tabIndex = searching ? -1 : 0
      title.setAttribute('aria-expanded', String(expanded))
      title.setAttribute('aria-disabled', String(searching))
    }
  }
  function renderAll() { document.querySelectorAll(listSelector).forEach(render) }
  // ModelSelect portals the menu directly into body. Ignore unrelated chat streaming.
  const observer = new MutationObserver(records => {
    if (records.some(r => r.target === document.body || r.target.closest?.('[id$="-models"], [role="group"][id$="-menu"]'))) renderAll()
  })
  observer.observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['aria-checked','data-provider-id','value']})
  document.addEventListener('input', e => { if(e.target.matches?.('input[role="searchbox"]')) renderAll() }, listener)
  function toggle(title) {
    if (title.getAttribute('aria-disabled') === 'true') return
    const group = title.parentElement, id = provider(group)
    if (!id) return
    choices.set(id, group.dataset.providerFold !== 'open')
    try { localStorage.setItem(key, JSON.stringify([...choices])) } catch { /* In-memory fallback. */ }
    renderAll()
  }
  const control = '[data-provider-fold] > ' + heading
  document.addEventListener('click', e => {
    const title = e.target.closest?.(control)
    if (title) { e.stopPropagation(); toggle(title) }
  }, listener)
  document.addEventListener('keydown', e => {
    const target = e.target, title = target.closest?.(control)
    if (title && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault(); e.stopPropagation(); toggle(title); return
    }
    const surface = target.closest?.('[role="group"][id$="-menu"]')
    const list = surface?.querySelector(listSelector)
    if (!list?.querySelector('[data-provider-fold]') || searchOf(list)?.value.trim()) return
    // Native key handling indexes the complete catalog. Use visible controls
    // only while browsing folded groups. A search uses the native index again.
    const controls = [...list.querySelectorAll(control + ', ' + option)].filter(el => !el.disabled && el.getClientRects().length)
    const index = controls.indexOf(target)
    const input = target === searchOf(list)
    if ((input || index >= 0) && ['ArrowDown','ArrowUp'].includes(e.key)) {
      e.preventDefault(); e.stopPropagation()
      if (controls.length) controls[(index < 0 ? (e.key === 'ArrowDown' ? 0 : controls.length - 1) : (index + (e.key === 'ArrowDown' ? 1 : -1) + controls.length) % controls.length)].focus()
    } else if (input && (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey))) {
      e.preventDefault(); e.stopPropagation()
      const active = document.getElementById(target.getAttribute('aria-activedescendant'))
      const row = controls.includes(active) ? active : controls.find(el => el.matches(option))
      if (row) row.click(); else controls[0]?.focus()
    }
  }, listener)
  renderAll()
  return () => {
    abort.abort(); observer.disconnect(); style.remove()
    for (const group of document.querySelectorAll('[data-provider-fold]')) {
      delete group.dataset.providerFold
      const title = group.querySelector(heading)
      for (const attr of ['role','tabindex','aria-expanded','aria-disabled']) title?.removeAttribute(attr)
    }
  }
}
