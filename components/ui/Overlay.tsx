'use client'

import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { buttonClass } from './Button'
import { cn } from './cn'

type ModalProps = {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  /** Stays in view below the scrolling content. */
  footer?: ReactNode
  /** Blocks closing while something is being saved. */
  busy?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** Where focus goes on close when the element that opened this is gone. */
  returnFocus?: () => HTMLElement | null | undefined
}

/** What to go back to after a dialog. A menu closes as its item opens one, so that means the menu's own button. */
function openerOf(active: Element | null) {
  const menu = active?.closest('[role="menu"]')
  return (menu ? document.getElementById(menu.getAttribute('aria-labelledby') ?? '') : active) as HTMLElement | null
}

function Modal({ open, onClose, title, description, children, footer, busy, returnFocus, className, overlay, compact }: ModalProps & { className: string; overlay: string; compact?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  return (
    <RadixDialog.Root open={open} onOpenChange={(next) => { if (!next && !busy) onClose() }}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="overlay-scrim fixed inset-0 z-60 bg-night/60" />
        <RadixDialog.Content
          {...(description ? {} : { 'aria-describedby': undefined })}
          className={cn(overlay, 'fixed z-61 flex flex-col overflow-hidden bg-white shadow-sheet', className)}
          // Focusing the title announces it and avoids opening the keyboard on touch screens.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            opener.current = openerOf(document.activeElement)
            heading.current?.focus()
          }}
          // Radix only knows how to go back to its own trigger component, and ours open from anywhere.
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            const target = returnFocus?.() ?? opener.current
            if (target?.isConnected) target.focus({ preventScroll: true })
          }}
        >
          <header className={cn('flex shrink-0 items-start justify-between gap-4 px-5 sm:px-6', compact ? 'pt-4 pb-1' : 'border-b border-line py-3.5')}>
            <div className="min-w-0 self-center">
              <RadixDialog.Title ref={heading} tabIndex={-1} className="type-heading text-lg wrap-anywhere">{title}</RadixDialog.Title>
              {description && <RadixDialog.Description className="mt-0.5 text-sm text-mute wrap-anywhere">{description}</RadixDialog.Description>}
            </div>
            <RadixDialog.Close disabled={busy} aria-label="Close" className={buttonClass({ variant: 'quiet', square: true, className: '-mr-2 text-mute hover:text-ink' })}>
              <X size={20} aria-hidden="true" />
            </RadixDialog.Close>
          </header>
          <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6', compact ? 'pt-0.5 pb-5 sm:pb-6' : 'py-5')}>{children}</div>
          {footer && <footer className={cn('shrink-0 bg-white px-5 sm:px-6', compact ? 'pb-5 sm:pb-6' : 'border-t border-line pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]')}>{footer}</footer>}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

/** Small dialogs ask one question, so they sit near the middle and skip the header rule. Larger ones hang from a fixed line, so they don't jump as their content changes. */
export function Dialog({ size = 'md', ...props }: ModalProps) {
  const small = size === 'sm'
  return <Modal {...props} overlay="overlay-dialog" compact={small} className={cn(
    'inset-x-4 mx-auto max-h-[80dvh] rounded-xl',
    small ? 'top-[46dvh] -translate-y-1/2' : 'top-[12dvh]',
    { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' }[size],
  )} />
}

/** Slides from the right on wide screens and up from the bottom on phones. */
export function Sheet({ size = 'md', ...props }: ModalProps) {
  return <Modal {...props} overlay="overlay-sheet" className={cn(
    'inset-x-0 bottom-0 max-h-[94dvh] rounded-t-2xl sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-full sm:rounded-none',
    { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-3xl' }[size],
  )} />
}
