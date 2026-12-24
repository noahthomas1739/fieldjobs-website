'use client'

import { ExternalLink, FileText } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Skeleton } from '@/components/ui/Display'
import { useResumeFile } from '@/hooks/useResumeFile'
import type { Applicant } from '@/lib/employer'

const isPdf = (url: string) => /\.pdf(?:[?#]|$)/i.test(url)

/** Opens a résumé on its own page: our viewer for PDFs, a document viewer for Word files. */
const resumeHref = ({ id, resume_url }: Applicant) => (!resume_url ? null
  : isPdf(resume_url) ? `/resume-viewer?applicationId=${encodeURIComponent(id)}` : `/api/view-resume-secure?url=${encodeURIComponent(resume_url)}`)

function Message({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid h-full min-h-56 place-items-center px-6 py-10 text-center">
      <div className="max-w-sm">
        <span aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-lg border border-line bg-white text-mute"><FileText size={22} /></span>
        <h3 className="mt-4 font-semibold text-ink">{title}</h3>
        <p className="mt-1 text-[0.9375rem] leading-relaxed text-mute">{children}</p>
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  )
}

/** A page's worth of placeholder lines. */
export function ResumeLoading() {
  return (
    <div role="status" aria-label="Loading the résumé" className="mx-auto h-full max-w-2xl space-y-3 bg-white p-10">
      <Skeleton className="h-6 w-1/2" /><Skeleton className="h-3.5 w-1/3" />
      <Skeleton className="mt-8 h-3.5" /><Skeleton className="h-3.5 w-11/12" /><Skeleton className="h-3.5 w-4/5" />
      <Skeleton className="mt-8 h-3.5" /><Skeleton className="h-3.5 w-5/6" />
    </div>
  )
}

export function ResumeFrame({ src, name, className }: { src: string; name: string; className?: string }) {
  return <iframe key={src} title={name ? `Résumé for ${name}` : 'Résumé'} src={`${src}#view=FitH&navpanes=0`} className={cn('size-full animate-fade border-0 bg-white', className)} />
}

export function OpenResume({ applicant, children = 'Open résumé', className }: { applicant: Applicant; children?: ReactNode; className?: string }) {
  const href = resumeHref(applicant)
  return href && <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass({ variant: 'outline', className })}>{children}<ExternalLink size={16} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
}

/** The résumé itself, beside the person it belongs to. */
export function ResumePreview({ applicant, name, askHref }: { applicant: Applicant; name: string; askHref: string }) {
  const url = applicant.resume_url
  const readable = !!url && isPdf(url)
  const { file, retry } = useResumeFile(readable ? `/api/secure-resume?applicationId=${encodeURIComponent(applicant.id)}` : null)

  if (!url) {
    return <Message title="No résumé attached" action={<a href={askHref} className={buttonClass({ variant: 'outline' })}>Ask {name} for one</a>}>{name} applied without one.</Message>
  }
  if (!readable) {
    return <Message title="Word document" action={<OpenResume applicant={applicant} />}>This résumé opens in a document viewer in a new tab.</Message>
  }
  if (!file) return <ResumeLoading />
  if (!file.src) {
    return <Message title="We couldn’t open this résumé" action={<Button variant="outline" onClick={retry}>Try again</Button>}>The file may have been moved or replaced.</Message>
  }
  return <ResumeFrame src={file.src} name={name} className="min-h-[70vh]" />
}
