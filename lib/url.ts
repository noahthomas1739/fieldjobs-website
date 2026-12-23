const LAYER = 'fieldjobsSheet'

/** Whether Back would close something we opened, such as a sheet on a phone. */
const hasLayer = () => !!window.history.state?.[LAYER]

/**
 * Changes the address bar without loading a page, and Next keeps useSearchParams
 * in step. It ignores calls that carry its own history state, so only our own
 * marker is ever passed along.
 *
 * `push` adds a step to go Back to. `layer` does too, and marks it as something
 * that sits on top of the page.
 */
export function writeUrl(change: (params: URLSearchParams) => void, mode: 'replace' | 'push' | 'layer' = 'replace') {
  const url = new URL(window.location.href)
  change(url.searchParams)
  if (mode === 'replace') window.history.replaceState(hasLayer() ? { [LAYER]: true } : null, '', url)
  else window.history.pushState(mode === 'layer' ? { [LAYER]: true } : null, '', url)
}

/** Closes a layer the way Back would, so history doesn't fill up with things already closed. */
export function closeLayer(change: (params: URLSearchParams) => void) {
  if (hasLayer()) window.history.back()
  else writeUrl(change)
}

/** Moves a dashboard to another section, dropping whatever the last one kept in the address bar. */
export function goToTab(tab: string, extra: Record<string, string> = {}, mode: 'push' | 'replace' = 'push') {
  writeUrl((params) => {
    for (const key of [...params.keys()]) params.delete(key)
    if (tab !== 'overview') params.set('tab', tab)
    for (const [key, value] of Object.entries(extra)) params.set(key, value)
  }, mode)
}
