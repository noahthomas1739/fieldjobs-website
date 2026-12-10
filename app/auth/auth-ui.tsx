'use client'

import { useState, type ComponentProps, type ReactNode } from 'react'

export const authInput = 'block min-h-11 w-full min-w-0 rounded-lg border border-gray-400 bg-white px-3 py-2 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700'
export const authPrimary = 'inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-700 px-4 py-2 text-center font-medium text-white hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60'
export const authSecondary = 'inline-flex min-h-11 items-center justify-center rounded-lg border border-gray-400 bg-white px-4 py-2 text-center font-medium text-ink hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 disabled:cursor-not-allowed disabled:opacity-60'
export const authLink = 'text-brand-700 underline underline-offset-4 hover:text-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700'
export const authError = 'rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 wrap-break-word'

export function AuthPanel({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="bg-surface px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-md">
        <header className="mb-6 text-center">
          <h1 className="text-balance text-2xl text-ink sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-body">{description}</p>}
        </header>
        <div className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-8">
          {children}
        </div>
      </div>
    </section>
  )
}

type PasswordInputProps = Omit<ComponentProps<'input'>, 'id' | 'type' | 'className'> & {
  id: string
  label: string
  hint?: string
}

export function PasswordInput({ id, label, hint, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false)
  const describedBy = [hint ? `${id}-hint` : null, props['aria-describedby']].filter(Boolean).join(' ')

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">{label}</label>
      <div className="relative">
        <input
          {...props}
          id={id}
          type={visible ? 'text' : 'password'}
          aria-describedby={describedBy || undefined}
          className={`${authInput} pr-20`}
        />
        <button
          type="button"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label.replace(/ \*$/, '').toLowerCase()}`}
          aria-controls={id}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 min-w-16 rounded-r-lg px-2 text-sm font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  )
}

export type OAuthProvider = 'google' | 'linkedin_oidc'

export const oauthOptions = {
  google: { redirectTo: 'https://field-jobs.co/auth/callback' },
  linkedin_oidc: {
    redirectTo: 'https://field-jobs.co/auth/callback',
    scopes: 'openid profile email',
    queryParams: { prompt: 'select_account' },
  },
}

export function OAuthButtons({ disabled, pending, onSelect }: {
  disabled: boolean
  pending: OAuthProvider | null
  onSelect: (provider: OAuthProvider) => void
}) {
  return (
    <div className="grid gap-2">
      <button type="button" onClick={() => onSelect('google')} disabled={disabled} className={`${authSecondary} gap-2`}>
        <svg aria-hidden="true" className="size-5 shrink-0" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        {pending === 'google' ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <button type="button" onClick={() => onSelect('linkedin_oidc')} disabled={disabled} className={`${authSecondary} gap-2`}>
        <svg aria-hidden="true" className="size-5 shrink-0 text-[#006097]" viewBox="0 0 24 24" fill="currentColor">
          <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
        </svg>
        {pending === 'linkedin_oidc' ? 'Opening LinkedIn…' : 'Continue with LinkedIn'}
      </button>
    </div>
  )
}
