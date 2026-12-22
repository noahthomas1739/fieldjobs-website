import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Employer dashboard',
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children
}
