'use client'

import { useEffect } from 'react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Display'

/** Stands in for a page that failed to render. The rest of the site keeps working around it. */
export default function PageError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { console.error(error) }, [error])
  return (
    <div role="alert" className="grid min-h-[60svh] place-items-center py-10">
      <EmptyState
        as="h1"
        industry="electric-td"
        title="Something broke on our side"
        action={<><Button onClick={() => window.location.reload()}>Try again</Button><ButtonLink href="/contact?about=broken" variant="outline">Tell us about it</ButtonLink></>}
      >
        Trying again usually clears it. If it keeps happening, let us know what you were doing{error.digest ? <> and mention code {error.digest}</> : ''}.
      </EmptyState>
    </div>
  )
}
