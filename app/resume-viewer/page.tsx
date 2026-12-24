import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ResumeLoading } from '@/components/employer/ResumePreview'
import { ResumeViewer } from '@/components/employer/ResumeViewer'

export const metadata: Metadata = { title: 'Résumé', robots: { index: false } }

export default function ResumeViewerPage() {
  return <Suspense fallback={<div className="h-[calc(100dvh-4rem)]"><ResumeLoading /></div>}><ResumeViewer /></Suspense>
}
