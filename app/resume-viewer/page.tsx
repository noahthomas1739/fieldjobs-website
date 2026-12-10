'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { AlertTriangle, FileText, Loader2, Lock } from 'lucide-react'

const applicationsPath = '/employer?tab=applications'
const primaryAction = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700'

type Preview = { documentUrl: string } | { status: number }

function ResumeViewerLoading() {
  return (
    <section className="grid min-h-[50svh] place-items-center bg-gray-50 px-4" role="status">
      <div className="text-center">
        <Loader2 aria-hidden="true" className="mx-auto mb-3 size-8 animate-spin text-brand-600" />
        <p className="text-gray-600">Loading résumé…</p>
      </div>
    </section>
  )
}

function ResumeViewerError({ status, onRetry }: { status?: number, onRetry: () => void }) {
  const isExpiredSession = status === 401
  const isForbidden = status === 403
  const isUnavailable = status === 404 || !status
  let description = 'Try loading the preview again, or return to your applications.'
  if (isExpiredSession) description = 'Sign in to your employer account, then reopen the résumé from Applications.'
  if (isForbidden) description = 'This résumé is available from the employer account that received the application.'
  if (isUnavailable) description = 'Open the résumé again from the original application.'

  return (
    <section className="grid min-h-[50svh] place-items-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-gray-200 bg-white p-5 text-center shadow-sm sm:p-8">
        <AlertTriangle aria-hidden="true" className="mx-auto mb-3 size-8 text-amber-700" />
        <h1 className="text-xl">Résumé preview unavailable</h1>
        <p className="mt-2 text-sm text-gray-600" role="status">{description}</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {isExpiredSession && <Link href={`/auth/login?redirect=${encodeURIComponent(applicationsPath)}`} className={primaryAction}>Sign in</Link>}
          {!isUnavailable && !isExpiredSession && !isForbidden && <button type="button" onClick={onRetry} className={primaryAction}>Try again</button>}
          <Link href={applicationsPath} className={isUnavailable || isForbidden ? primaryAction : 'inline-flex min-h-11 items-center px-2 font-medium text-brand-700 underline'}>
            Back to applications
          </Link>
        </div>
      </div>
    </section>
  )
}

function ResumeViewerContent({ endpoint }: { endpoint: string }) {
  const [preview, setPreview] = useState<Preview | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!endpoint) return
    const controller = new AbortController()
    let objectUrl: string | undefined

    async function loadPreview() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: 'no-store' })
        if (!response.ok) {
          setPreview({ status: response.status })
          return
        }
        const document = await response.blob()
        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(document)
        setPreview({ documentUrl: objectUrl })
      } catch {
        if (!controller.signal.aborted) setPreview({ status: 500 })
      }
    }

    void loadPreview()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [attempt, endpoint])

  function retry() {
    setPreview(null)
    setAttempt(previous => previous + 1)
  }

  if (!endpoint) return <ResumeViewerError onRetry={retry} />
  if (!preview) return <ResumeViewerLoading />
  if ('status' in preview) return <ResumeViewerError status={preview.status} onRetry={retry} />

  return (
    <section className="bg-gray-50 px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <FileText aria-hidden="true" className="size-6 shrink-0 text-brand-600" />
            <h1 className="text-xl">Résumé viewer</h1>
          </div>
          <Link href={applicationsPath} className="inline-flex min-h-11 items-center rounded-lg border border-gray-300 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50">
            Back to applications
          </Link>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-gray-200 bg-amber-50 px-4 py-2 sm:px-5">
          <p className="flex items-center gap-2 text-sm text-amber-950">
            <Lock aria-hidden="true" className="size-4 shrink-0" />
            Confidential résumé for recruitment use only.
          </p>
          <a href={endpoint} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-800 underline">
            Open PDF in a new tab
          </a>
        </div>
        <iframe
          src={`${preview.documentUrl}#toolbar=0`}
          className="block h-[72svh] min-h-80 w-full border-0"
          title="Candidate résumé PDF"
        />
      </div>
    </section>
  )
}

function ResumeViewerRoute() {
  const params = useSearchParams()
  const applicationId = params.get('applicationId')
  const resumeUrl = params.get('url')
  let endpoint = ''
  if (applicationId) endpoint = `/api/secure-resume?applicationId=${encodeURIComponent(applicationId)}`
  else if (resumeUrl) endpoint = `/api/secure-resume?url=${encodeURIComponent(resumeUrl)}`
  return <ResumeViewerContent key={endpoint} endpoint={endpoint} />
}

export default function ResumeViewerPage() {
  return (
    <Suspense fallback={<ResumeViewerLoading />}>
      <ResumeViewerRoute />
    </Suspense>
  )
}
