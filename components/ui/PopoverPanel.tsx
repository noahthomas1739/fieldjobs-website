'use client'

import * as RadixPopover from '@radix-ui/react-popover'
import { useRef, type ReactNode, type RefObject } from 'react'
import { cn } from './cn'

export function PopoverPanel({ open, onOpenChange, button, label, className, children }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  button: RefObject<HTMLButtonElement | null>
  label: string
  className?: string
  children: ReactNode
}) {
  // Someone who clicks elsewhere has already chosen where they want to be.
  const leftForElsewhere = useRef(false)
  return (
    <RadixPopover.Root open={open} onOpenChange={onOpenChange}>
      <RadixPopover.Anchor virtualRef={button as RefObject<HTMLButtonElement>} />
      <RadixPopover.Portal>
        <RadixPopover.Content
          aria-label={label}
          sideOffset={8}
          align="start"
          collisionPadding={12}
          onOpenAutoFocus={() => { leftForElsewhere.current = false }}
          onInteractOutside={(event) => {
            // The button closes its own panel. Closing here too would open it straight back up.
            if (button.current?.contains(event.target as Node)) event.preventDefault()
            else leftForElsewhere.current = true
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (!leftForElsewhere.current) button.current?.focus({ preventScroll: true })
          }}
          className={cn('overlay-pop z-50 max-h-(--radix-popover-content-available-height) overflow-y-auto rounded-xl border border-line bg-white p-2 shadow-float focus:outline-none', className)}
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  )
}
