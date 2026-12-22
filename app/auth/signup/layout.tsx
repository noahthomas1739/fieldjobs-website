import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a free FieldJobs account as a job seeker or employer.',
  alternates: { canonical: '/auth/signup' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
