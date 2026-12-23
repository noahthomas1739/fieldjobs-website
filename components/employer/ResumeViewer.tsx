'use client'

import { ArrowLeft, Download, ExternalLink } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { ResumeFrame, ResumeLoading } from '@/components/employer/ResumePreview'
import { Button, ButtonLink, buttonClass } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Display'
import { useResumeFile } from '@/hooks/useResumeFile'
import { withReturnTo } from '@/lib/return-to'

/** Why a résumé didn't open, and the way forward from there. */
function problem(status: number | null, here: string, back: string, retry: () => void): { title: string; body: string; action: ReactNode } {
  const applicants = <ButtonLink href={back}>Go to applicants</ButtonLink>
  if (status === 401) return { title: 'Log in to see this résumé', body: 'Use the employer account the person applied to.', action: <ButtonLink href={withReturnTo('/auth/login', here)}>Log in</ButtonLink> }
  if (status === 403) return { title: 'This résumé belongs to another account', body: 'Only the employer someone applied to can open their résumé.', action: applicants }
  if (status === 404) return { title: 'We couldn’t find this résumé', body: 'The file may have been moved or replaced. Their details are still with your applicants.', action: applicants }
  if (status === null) return { title: 'This link is missing something', body: 'Open the résumé again from your applicants.', action: applicants }
  return { title: 'We couldn’t open this résumé', body: 'Try again in a moment.', action: <><Button onClick={retry}>Try again</Button><ButtonLink href={back} variant="outline">Go to applicants</ButtonLink></> }
}

/** One résumé on a page of its own. */
export function ResumeViewer() {
  const params = useSearchParams()
  const applicationId = params.get('applicationId')
  const link = params.get('url')
  const url = applicationId ? `/api/secure-resume?applicationId=${encodeURIComponent(applicationId)}` : link ? `/api/secure-resume?url=${encodeURIComponent(link)}` : null
  const back = `/employer?tab=applications${applicationId ? `&applicant=${encodeURIComponent(applicationId)}` : ''}`
  const { file, retry } = useResumeFile(url)
  const name = file?.name ?? ''

  useEffect(() => { if (name) document.title = `${name} résumé | FieldJobs` }, [name])

  if (!url || (file && !file.src)) {
    const { title, body, action } = problem(url ? file?.status ?? 0 : null, `/resume-viewer?${params}`, back, retry)
    return <div role="alert" className="grid min-h-[calc(100dvh-8rem)] place-items-center"><EmptyState as="h1" industry="electric-td" title={title} action={action}>{body}</EmptyState></div>
  }

  return (
    <div className="flex h-[calc(100dvh-4rem)] min-h-[32rem] flex-col">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[88rem] flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link href={back} aria-label="Back to applicants" className={buttonClass({ variant: 'quiet', square: true, className: '-ml-3' })}><ArrowLeft size={20} aria-hidden="true" /></Link>
          <div className="min-w-0 flex-1">
            <h1 className="type-heading truncate text-lg">{name || 'Résumé'}</h1>
            <p className="truncate text-sm text-mute">Confidential, for recruiting only</p>
          </div>
          {file?.src && (
            <div className="flex animate-fade gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
              <a href={url} target="_blank" rel="noreferrer" className={buttonClass({ variant: 'outline' })}><ExternalLink size={17} aria-hidden="true" />Open the PDF<span className="sr-only"> (opens in a new tab)</span></a>
              <a href={file.src} download={`${name ? `${name} ` : ''}résumé.pdf`} className={buttonClass({ variant: 'outline' })}><Download size={17} aria-hidden="true" />Download</a>
            </div>
          )}
        </div>
      </header>
      <div className="min-h-0 flex-1 bg-hair">{file?.src ? <ResumeFrame src={file.src} name={name} /> : <ResumeLoading />}</div>
    </div>
  )
}
