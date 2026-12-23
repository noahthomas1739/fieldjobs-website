'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Logo } from '@/components/brand/Logo'

const groups = [
  { title: 'Job seekers', links: [['Browse jobs', '/'], ['Job alerts', '/?alerts=true'], ['Your profile', '/dashboard?tab=profile'], ['Career resources', '/resources']] },
  { title: 'Employers', links: [['Post a job', '/employers'], ['Pricing', '/employers#plans'], ['Search résumés', '/employer?tab=resume-search'], ['Employer dashboard', '/employer']] },
  { title: 'FieldJobs', links: [['Contact', '/contact'], ['Privacy policy', '/privacy'], ['Terms of service', '/terms']] },
] as const

const working = ['/employer', '/dashboard', '/admin', '/auth', '/resume-viewer']

export default function Footer() {
  const pathname = usePathname()

  // Someone in the middle of something doesn't need a site map under it.
  if (working.some((path) => pathname === path || pathname.startsWith(`${path}/`))) {
    return (
      <footer className="border-t border-line text-sm text-mute">
        <div className="mx-auto flex max-w-[88rem] flex-wrap items-center justify-between gap-x-8 gap-y-1 px-4 py-3 sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} FieldJobs</p>
          <nav aria-label="FieldJobs" className="-mx-2 flex flex-wrap">
            {groups[2].links.map(([label, href]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center rounded-lg px-2 transition-colors hover:text-brand-700">{label}</Link>)}
          </nav>
        </div>
      </footer>
    )
  }

  return (
    <footer className="on-dark bg-night text-slate-300">
      {/* Earth hatching: on a section drawing, this is what marks everything below the ground line. */}
      <svg aria-hidden="true" className="h-3 w-full text-slate-600" preserveAspectRatio="none">
        <defs>
          <pattern id="earth" width="44" height="12" patternUnits="userSpaceOnUse">
            <path d="M12,2 l-7,8 M19,2 l-7,8 M26,2 l-7,8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          </pattern>
        </defs>
        <rect width="100%" height="12" fill="url(#earth)" />
      </svg>
      <div className="mx-auto max-w-[88rem] px-4 pt-10 pb-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" aria-label="FieldJobs home" className="inline-flex min-h-11 items-center rounded-lg"><Logo /></Link>
            <p className="mt-3 max-w-xs text-[0.9375rem] leading-relaxed">Contract and permanent work for the people who build, run and repair things on site.</p>
          </div>
          {groups.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2 className="text-[0.9375rem] font-semibold text-white">{title}</h2>
              <ul className="mt-2">
                {links.map(([label, href]) => (
                  <li key={label}><Link href={href} className="inline-flex min-h-10 items-center rounded text-[0.9375rem] decoration-slate-500 underline-offset-4 transition-colors hover:text-white hover:underline pointer-coarse:min-h-11">{label}</Link></li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <p className="mt-10 border-t border-night-line pt-6 text-sm">© {new Date().getFullYear()} FieldJobs</p>
      </div>
    </footer>
  )
}
