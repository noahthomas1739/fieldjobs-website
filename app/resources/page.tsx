import type { Metadata } from 'next'
import Link from 'next/link'
import { Briefcase, Mail, Users } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Resources',
  description: 'Create an account, explore employer plans or set up job alerts on FieldJobs.',
  alternates: { canonical: '/resources' },
}

const resources = [
  {
    title: 'Create Account',
    description: 'Join our community of technical professionals',
    action: 'Register Now',
    href: '/auth/signup',
    icon: Users,
  },
  {
    title: 'For Employers',
    description: 'Explore our hiring solutions and pricing',
    action: 'View Employer Plans',
    href: '/employers',
    icon: Briefcase,
  },
  {
    title: 'Job Alerts',
    description: 'Get notified about new opportunities',
    action: 'Set Up Alerts',
    href: '/?alerts=true',
    icon: Mail,
  },
]

export default function ResourcesPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-center text-3xl font-bold sm:mb-8">Resources &amp; Links</h1>

      <div className="grid gap-4 md:grid-cols-3 lg:gap-6">
        {resources.map(({ title, description, action, href, icon: Icon }) => (
          <div key={href} className="flex flex-col rounded-lg border border-border bg-white p-4 text-center shadow-sm lg:p-6">
            <h2 className="mb-2 flex items-center justify-center gap-2 text-xl font-bold text-brand-700">
              <Icon aria-hidden="true" size={20} className="shrink-0" />
              {title}
            </h2>
            <p className="mb-4 flex-1">{description}</p>
            <Link
              href={href}
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              {action}
            </Link>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-lg bg-gray-50 px-4 py-3 sm:px-6">
        <h2 className="text-lg font-bold">Questions?</h2>
        <Link
          href="/contact"
          className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-800"
        >
          Contact Us
        </Link>
      </div>
    </div>
  )
}
