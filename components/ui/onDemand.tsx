'use client'

import { lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { Spinner } from './Button'

/** Waits a while, or until the connection comes back if that happens first. */
function pause(ms: number) {
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer)
      window.removeEventListener('online', done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    window.addEventListener('online', done)
  })
}

async function keepTrying<T>(load: () => Promise<T>) {
  for (let wait = 1000; ; wait = Math.min(wait * 2, 15_000)) {
    try {
      return await load()
    } catch (error) {
      if (typeof window === 'undefined') throw error
      await pause(wait)
    }
  }
}

/**
 * A part of a page that follows after it, so nobody waits for what they may never open.
 *
 * Losing the connection costs that part and nothing else: the page stays up while the
 * download is tried again. Until then `standIn` is shown, given the same props.
 */
export function onDemand<P extends object>(load: () => Promise<ComponentType<P>>, standIn: (props: P) => ReactNode) {
  type Loaded = { default: ComponentType<P> }
  let loaded: Loaded | undefined
  let loading: Promise<Loaded> | undefined
  const preload = () => (loading ??= keepTrying(load).then((part) => (loaded = { default: part })))
  // React takes anything with a `then`. One that answers on the spot means a part that's already here never flashes its stand-in.
  const ready = { then: (give: (part?: Loaded) => void) => give(loaded) } as Promise<Loaded>
  const Part = lazy(() => (loaded ? ready : preload()))
  const OnDemand = (props: P) => <Suspense fallback={standIn(props)}><Part {...props} /></Suspense>
  return Object.assign(OnDemand, { preload })
}

/** Fetches parts before anyone asks for them, as soon as the page itself is up. */
export function usePreload(parts: readonly { preload: () => Promise<unknown> }[]) {
  useEffect(() => { for (const { preload } of parts) void preload() }, [parts])
}

/** Stands in for a dialog someone has asked for. It only shows once the wait is long enough to notice. */
export function Opening() {
  return (
    <p role="status" className="pointer-events-none fixed inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-70 flex justify-center">
      <span className="flex animate-fade items-center gap-2.5 rounded-full bg-ink py-2.5 pr-5 pl-4 text-[0.9375rem] font-medium text-white shadow-float [animation-delay:350ms]"><Spinner />Opening</span>
    </p>
  )
}
