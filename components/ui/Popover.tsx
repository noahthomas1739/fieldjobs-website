'use client'

import { useRef, useState, type ReactNode } from 'react'
import { onDemand, Opening } from './onDemand'

const PopoverPanel = onDemand(() => import('./PopoverPanel').then((module) => module.PopoverPanel), ({ open }) => open && <Opening />)

/** A button with a panel that opens beside it. `data-state` on the button is `open` or `closed`. */
export function Popover({ button: content, label, className, panelClassName, children }: {
  button: ReactNode
  /** Names the panel for screen readers. */
  label: string
  className?: string
  panelClassName?: string
  children: ReactNode
}) {
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button ref={button} type="button" aria-haspopup="dialog" aria-expanded={open} data-state={open ? 'open' : 'closed'} onClick={() => setOpen(!open)} className={className}>{content}</button>
      <PopoverPanel open={open} onOpenChange={setOpen} button={button} label={label} className={panelClassName}>{children}</PopoverPanel>
    </>
  )
}
