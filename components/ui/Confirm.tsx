'use client'

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { onDemand, Opening } from './onDemand'

// Every page carries the provider, but few ever ask, so the dialog comes along only when one does.
const Dialog = onDemand(() => import('./Overlay').then((module) => module.Dialog), ({ open }) => open && <Opening />)

type ConfirmOptions = { title: string; body: ReactNode; action: string; cancel?: string; danger?: boolean }

const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null)

/** `await confirm({...})` resolves true only when the person chooses the action. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const [open, setOpen] = useState(false)
  const settle = useRef<(confirmed: boolean) => void>(() => {})

  const confirm = useCallback((next: ConfirmOptions) => new Promise<boolean>((resolve) => {
    settle.current(false)
    settle.current = resolve
    setOptions(next)
    setOpen(true)
  }), [])

  function finish(confirmed: boolean) {
    settle.current(confirmed)
    settle.current = () => {}
    setOpen(false)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <Dialog open={open} onClose={() => finish(false)} title={options.title} size="sm" footer={(
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => finish(false)}>{options.cancel ?? 'Cancel'}</Button>
            <Button variant={options.danger ? 'danger' : 'primary'} onClick={() => finish(true)}>{options.action}</Button>
          </div>
        )}>
          <div className="space-y-3 text-[0.9375rem] leading-relaxed">{options.body}</div>
        </Dialog>
      )}
    </ConfirmContext.Provider>
  )
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext)
  if (!confirm) throw new Error('useConfirm requires a ConfirmProvider')
  return confirm
}
