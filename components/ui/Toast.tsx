'use client'

import { Check, Info, TriangleAlert, X } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { cn } from './cn'

type Tone = 'success' | 'error' | 'info'
type ToastItem = {
  id: number
  message: string
  detail?: string
  tone: Tone
  duration: number
  action?: { label: string; onClick: () => void }
  /** Runs when the message goes away and its action was not used, so an Undo can hold something back until then. */
  onGone?: () => void
  leaving?: boolean
}

let items: ToastItem[] = []
let nextId = 1
const listeners = new Set<() => void>()
const empty: ToastItem[] = []

function update(next: ToastItem[]) {
  items = next
  listeners.forEach((listener) => listener())
}

function dismissToast(id: number, used = false) {
  const item = items.find((candidate) => candidate.id === id)
  if (!item || item.leaving) return
  update(items.map((other) => (other.id === id ? { ...other, leaving: true } : other)))
  setTimeout(() => update(items.filter((other) => other.id !== id)), 220)
  if (!used) item.onGone?.()
}

/** Shows a short confirmation. Returns its id so callers can dismiss it early. */
export function toast(message: string, options: Partial<Omit<ToastItem, 'id' | 'message' | 'leaving'>> = {}) {
  const id = nextId++
  const tone = options.tone ?? 'success'
  const duration = options.duration ?? (options.action || tone === 'error' || options.detail ? 8000 : 4500)
  update([...items, { id, message, ...options, tone, duration }])
  // Three at a time is plenty; the oldest makes way.
  const standing = items.filter((item) => !item.leaving)
  if (standing.length > 3) dismissToast(standing[0].id)
  return id
}

const icons = { success: Check, error: TriangleAlert, info: Info }

function ToastRow({ item }: { item: ToastItem }) {
  const [paused, setPaused] = useState(false)
  const remaining = useRef(item.duration)
  const Icon = icons[item.tone]

  // The countdown stops while someone is reading or about to press the action.
  useEffect(() => {
    if (paused || item.leaving) return
    const started = Date.now()
    const timer = setTimeout(() => dismissToast(item.id), remaining.current)
    return () => {
      clearTimeout(timer)
      remaining.current -= Date.now() - started
    }
  }, [paused, item.id, item.leaving])

  return (
    <li
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={cn('grid transition-[grid-template-rows,opacity,transform] duration-200 ease-out', item.leaving ? 'grid-rows-[0fr] translate-y-2 opacity-0' : 'grid-rows-[1fr] animate-rise')}
    >
      <div className="min-h-0">
        <div className="pointer-events-auto mt-2 flex items-start gap-3 rounded-xl bg-ink py-2 pr-2 pl-3.5 text-white shadow-float">
          <span className={cn('mt-2.5 grid size-5 shrink-0 place-items-center rounded-full', { success: 'bg-go-200 text-go-700', error: 'bg-stop-200 text-stop-700', info: 'bg-brand-200 text-brand-800' }[item.tone])}>
            <Icon size={13} strokeWidth={2.75} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 py-2 text-[0.9375rem] leading-snug wrap-anywhere">
            <p className="font-medium">{item.message}</p>
            {item.detail && <p className="mt-0.5 text-sm text-slate-300">{item.detail}</p>}
          </div>
          {item.action && (
            <button type="button" onClick={() => { item.action?.onClick(); dismissToast(item.id, true) }} className="min-h-10 shrink-0 rounded-lg px-3 text-sm font-semibold text-accent-500 transition-colors hover:bg-white/10">
              {item.action.label}
            </button>
          )}
          <button type="button" aria-label="Dismiss" onClick={() => dismissToast(item.id)} className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </li>
  )
}

export function Toaster() {
  const current = useSyncExternalStore(
    (listener) => { listeners.add(listener); return () => listeners.delete(listener) },
    () => items,
    () => empty,
  )
  return (
    <section aria-label="Notifications" className="on-dark pointer-events-none fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-70 mx-auto max-w-md sm:right-6 sm:left-auto sm:mx-0 sm:w-[26rem]">
      <ol aria-live="polite" aria-relevant="additions" className="flex flex-col">
        {current.map((item) => <ToastRow key={item.id} item={item} />)}
      </ol>
    </section>
  )
}
