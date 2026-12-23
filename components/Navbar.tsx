'use client'

import { Bell, BriefcaseBusiness, FileText, LayoutDashboard, LogOut, Menu as MenuIcon, UserRound, UsersRound, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AccountButton } from '@/components/AccountButton'
import { Logo } from '@/components/brand/Logo'
import { ButtonLink, buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { onDemand } from '@/components/ui/onDemand'
import { useAuth } from '@/hooks/useAuth'
import { accountTypeOf } from '@/lib/account'

// Only people who are signed in need the menu, so nobody else downloads it. A press before it arrives opens it once it does.
const AccountMenu = onDemand(
  () => import('@/components/AccountMenu').then((module) => module.AccountMenu),
  ({ initial, onOpenChange }) => <AccountButton initial={initial} onClick={() => onOpenChange(true)} />,
)

const links = [
  { href: '/', label: 'Find jobs' },
  { href: '/employers', label: 'For employers' },
  { href: '/resources', label: 'Resources' },
]

const accountLinks = {
  employer: [
    { href: '/employer', label: 'Dashboard', Icon: LayoutDashboard },
    { href: '/employer?tab=jobs', label: 'Job postings', Icon: BriefcaseBusiness },
    { href: '/employer?tab=applications', label: 'Applicants', Icon: UsersRound },
    { href: '/employer?tab=profile', label: 'Company profile', Icon: UserRound },
  ],
  job_seeker: [
    { href: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { href: '/dashboard?tab=applied', label: 'Applications', Icon: FileText },
    { href: '/dashboard?tab=alerts', label: 'Job alerts', Icon: Bell },
    { href: '/dashboard?tab=profile', label: 'Profile and résumé', Icon: UserRound },
  ],
}

export function Navbar() {
  const { user, loading, signOut } = useAuth()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const type = accountTypeOf(user)
  const initial = (user?.user_metadata?.first_name || user?.user_metadata?.company_name || user?.email || '?').charAt(0).toUpperCase()
  const items = type ? accountLinks[type] : [{ href: '/auth/account-type', label: 'Finish setup', Icon: UserRound }]

  useEffect(() => { setOpen(false) }, [pathname])

  return (
    <nav
      aria-label="Main"
      className="on-dark relative z-50 bg-night text-white"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return
        setOpen(false)
        menuButton.current?.focus()
      }}
    >
      <div className="mx-auto flex h-16 max-w-[88rem] items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="FieldJobs home" className="flex min-h-11 items-center rounded-lg"><Logo priority /></Link>

        <div className="ml-7 hidden items-center gap-1 md:flex">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} className="group relative flex min-h-11 items-center rounded-lg px-3 text-[0.9375rem] font-medium text-slate-300 transition-colors hover:text-white aria-[current=page]:text-white">
              {label}
              <span aria-hidden="true" className="absolute inset-x-3 bottom-1.5 h-0.5 origin-left scale-x-0 rounded-full bg-accent-500 transition-transform duration-300 ease-out group-hover:scale-x-100 group-aria-[current=page]:scale-x-100" />
            </Link>
          ))}
        </div>

        <div className={cn('ml-auto flex items-center gap-2 transition-opacity duration-300', loading && 'pointer-events-none opacity-0')}>
          {user ? (
            <AccountMenu open={accountOpen} onOpenChange={setAccountOpen} initial={initial} email={user.email} items={items} onLogOut={() => void signOut()} />
          ) : (
            <Link href="/auth/login" className="flex min-h-11 items-center rounded-lg px-3 text-[0.9375rem] font-medium transition-colors hover:bg-white/10">Log in</Link>
          )}
          {type !== 'job_seeker' && pathname !== '/employer' && (
            <ButtonLink href={type === 'employer' ? '/employer?tab=jobs&new=1' : '/employers'} className="max-md:hidden">Post a job</ButtonLink>
          )}
        </div>

        <button
          ref={menuButton}
          type="button"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen(!open)}
          className={buttonClass({ variant: 'on-dark-outline', square: true, className: 'border-transparent! md:hidden' })}
        >
          <MenuIcon size={22} aria-hidden="true" className={cn('col-start-1 row-start-1 transition duration-200', open && 'scale-50 rotate-90 opacity-0')} />
          <X size={22} aria-hidden="true" className={cn('absolute transition duration-200', !open && 'scale-50 -rotate-90 opacity-0')} />
        </button>
      </div>

      <div
        id="mobile-navigation"
        inert={!open}
        className={cn('absolute inset-x-0 top-full grid border-t border-night-line bg-night shadow-float transition-[grid-template-rows,visibility] duration-300 ease-out md:hidden', open ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr] border-t-0')}
      >
        <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto">
          <div className="grid gap-0.5 px-2 py-3">
            {[...links, { href: '/contact', label: 'Contact' }].map(({ href, label }) => (
              <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} onClick={() => setOpen(false)} className="flex min-h-12 items-center rounded-lg px-3 text-lg font-medium text-slate-300 hover:bg-white/10 aria-[current=page]:bg-white/10 aria-[current=page]:text-white">{label}</Link>
            ))}
            {!loading && user && (
              <div className="mt-2 grid gap-0.5 border-t border-night-line pt-3">
                {items.map(({ href, label, Icon }) => <Link key={href} href={href} onClick={() => setOpen(false)} className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-slate-300 hover:bg-white/10"><Icon size={18} aria-hidden="true" />{label}</Link>)}
                <button type="button" onClick={() => { setOpen(false); void signOut() }} className="flex min-h-12 items-center gap-3 rounded-lg px-3 text-left text-slate-300 hover:bg-white/10"><LogOut size={18} aria-hidden="true" />Log out</button>
              </div>
            )}
            {!loading && !user && (
              <div className="mt-2 grid grid-cols-2 gap-2 px-1">
                <ButtonLink href="/auth/login" variant="on-dark-outline" onClick={() => setOpen(false)}>Log in</ButtonLink>
                <ButtonLink href="/employers" onClick={() => setOpen(false)}>Post a job</ButtonLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  )
}
