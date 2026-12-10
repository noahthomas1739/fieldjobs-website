'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'

export default function DashboardDialog({
  label,
  onDismiss,
  size = 'medium',
  children,
}: {
  label: string
  onDismiss: () => void
  size?: 'small' | 'medium' | 'large'
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const sizeClass = { small: 'max-w-md', medium: 'max-w-lg', large: 'max-w-2xl' }[size]

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const returnFocus = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (returnFocus instanceof HTMLElement && returnFocus.isConnected) {
        returnFocus.focus({ preventScroll: true })
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-label={label}
      onCancel={(event) => {
        event.preventDefault()
        onDismiss()
      }}
      className={`m-auto max-h-[calc(100dvh_-_2rem)] w-[calc(100%_-_2rem)] overflow-y-auto overscroll-contain rounded-lg bg-white p-4 text-gray-900 shadow-xl backdrop:bg-black/50 sm:p-6 ${sizeClass}`}
    >
      {children}
    </dialog>
  )
}
