'use client'

import { useState, type ComponentProps } from 'react'
import { Button } from './Button'

/** A button that shows it's working for as long as its action takes. */
export function ActionButton({ onAction, ...props }: Omit<ComponentProps<typeof Button>, 'loading' | 'onClick'> & { onAction: () => void | Promise<void> }) {
  const [working, setWorking] = useState(false)
  return (
    <Button
      {...props}
      loading={working}
      onClick={() => {
        const work = onAction()
        if (!work) return
        setWorking(true)
        void work.finally(() => setWorking(false))
      }}
    />
  )
}
