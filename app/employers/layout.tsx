import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Hiring Plans & Pricing for Technical Employers',
  description: 'Post technical jobs on FieldJobs. Your first job is free for 90 days, then choose a single posting, Enterprise or Unlimited plan.',
  alternates: { canonical: '/employers' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
