'use client'

import { useEffect } from 'react'
import { Structure } from '@/components/brand/Structures'
import { Button, buttonClass } from '@/components/ui/Button'
import { gothic } from './font'
import './globals.css'

// A full page load, not a client-side move: whatever failed is still in memory.
const home = '/'

/** The last resort, for when the frame around every page fails. It brings its own and leans on nothing else. */
export default function SiteError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => { console.error(error) }, [error])
  return (
    <html lang="en" className={gothic.variable}>
      <body className="on-dark flex min-h-dvh flex-col bg-night font-sans text-slate-300">
        <title>Something broke | FieldJobs</title>
        <main role="alert" className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-6 pt-16">
          <img src="/fieldjobs-logo.svg" alt="FieldJobs" width={200} height={50} className="h-10 w-auto self-start" />
          <h1 className="type-title mt-10 text-3xl text-white">Something broke on our side</h1>
          <p className="mt-3 text-lg leading-relaxed">Loading the page again usually clears it.{error.digest ? ` If it keeps happening, tell us and mention code ${error.digest}.` : ''}</p>
          <div className="mt-7 flex flex-wrap gap-2">
            <Button variant="on-dark" onClick={() => window.location.reload()}>Load it again</Button>
            <a href={home} className={buttonClass({ variant: 'on-dark-outline' })}>Go to the home page</a>
          </div>
        </main>
        <Structure industry="electric-td" trace className="mx-auto mt-12 h-44 text-brand-300" />
      </body>
    </html>
  )
}
