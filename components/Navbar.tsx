'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'

const links = [
  { href: '/', label: 'Find Jobs' },
  { href: '/employers', label: 'Employers' },
  { href: '/resources', label: 'Resources' },
]

const primaryAction = 'min-h-11 items-center justify-center rounded-md bg-brand-600 px-3 text-sm font-medium text-white hover:bg-brand-700'
const secondaryAction = 'min-h-11 items-center justify-center rounded-md border border-gray-400 px-3 text-sm text-white hover:bg-white hover:text-gray-900'

export function Navbar() {
  const { user, loading, signOut } = useAuth()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const accountType = user?.user_metadata?.account_type || user?.app_metadata?.account_type || user?.user_metadata?.accountType
  const accountHref = accountType === 'employer' ? '/employer' : accountType ? '/dashboard' : '/auth/account-type'
  const accountLabel = accountType === 'employer' ? 'Dashboard' : accountType ? 'My Profile' : 'Finish setup'

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  return (
    <nav
      aria-label="Main navigation"
      className="sticky top-0 z-50 bg-gray-900 text-white"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false)
          menuButton.current?.focus()
        }
      }}
    >
      <div className="relative mx-auto max-w-6xl px-4">
        <div className="flex h-16 items-center justify-between gap-3">
          <Link href="/" className="flex min-h-11 shrink-0 items-center rounded hover:opacity-90" onClick={() => setMenuOpen(false)}>
            <img src="/fieldjobs-logo.svg" alt="FieldJobs home" className="h-8 w-auto sm:h-10" />
          </Link>

          <div className="hidden items-center gap-6 md:flex">
            {links.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} className="rounded py-2 text-gray-200 hover:text-white aria-[current=page]:text-white aria-[current=page]:underline aria-[current=page]:underline-offset-4">
                {label}
              </Link>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!loading && (user ? (
              <Link href={accountHref} className={`inline-flex ${primaryAction}`} onClick={() => setMenuOpen(false)}>{accountLabel}</Link>
            ) : (
              <Link href="/auth/login" className={`inline-flex ${secondaryAction}`} onClick={() => setMenuOpen(false)}>Log in</Link>
            ))}
            {!loading && (user ? (
              <button type="button" onClick={signOut} className={`hidden md:inline-flex ${secondaryAction}`}>Log out</button>
            ) : (
              <Link href="/employers" className={`hidden md:inline-flex ${primaryAction}`}>Post a job</Link>
            ))}
            <button
              ref={menuButton}
              type="button"
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              className="grid size-11 place-items-center rounded-md hover:bg-gray-800 md:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <div
          id="mobile-navigation"
          hidden={!menuOpen}
          className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-gray-700 bg-gray-900 px-4 py-2 shadow-lg md:hidden"
        >
          {links.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined} className="flex min-h-11 items-center rounded px-3 text-gray-200 hover:bg-gray-800 aria-[current=page]:bg-gray-800 aria-[current=page]:text-white" onClick={() => setMenuOpen(false)}>
              {label}
            </Link>
          ))}
          <Link href="/contact" className="flex min-h-11 items-center rounded px-3 text-gray-200 hover:bg-gray-800" onClick={() => setMenuOpen(false)}>Contact</Link>
          {!loading && (user ? (
            <button type="button" onClick={() => { setMenuOpen(false); void signOut() }} className="flex min-h-11 w-full items-center rounded px-3 text-gray-200 hover:bg-gray-800">Log out</button>
          ) : (
            <Link href="/employers" className={`flex ${primaryAction} my-2 w-full`} onClick={() => setMenuOpen(false)}>Post a job</Link>
          ))}
        </div>
      </div>
    </nav>
  )
}
