'use client'

import { ArrowUpRight, MailOpen } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button, buttonClass } from '@/components/ui/Button'
import { Notice } from '@/components/ui/Display'
import { AuthHeader } from './AuthShell'
import { inboxFor } from './email'

const WAIT = 30

/** Says a link is on its way, takes people to their inbox, and can send it again. */
export function MailSent({ email, children, onResend, onChange }: {
  email: string
  children: ReactNode
  /** Resolves to a message if it couldn't be sent. */
  onResend: () => Promise<string | null>
  onChange: () => void
}) {
  const inbox = inboxFor(email)
  const [wait, setWait] = useState(WAIT)
  const [sending, setSending] = useState(false)
  const [outcome, setOutcome] = useState<{ sent: boolean; message: string } | null>(null)

  useEffect(() => { document.getElementById('auth-title')?.focus() }, [])
  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  async function resend() {
    setSending(true)
    setOutcome(null)
    const problem = await onResend()
    setSending(false)
    setOutcome(problem ? { sent: false, message: problem } : { sent: true, message: 'Sent again. Use the newest email, because older links stop working.' })
    if (!problem) setWait(WAIT)
  }

  return (
    <div className="animate-rise">
      <span aria-hidden="true" className="mb-5 grid size-12 place-items-center rounded-xl bg-brand-50 text-brand-700"><MailOpen size={24} /></span>
      <AuthHeader title="Check your email">{children}</AuthHeader>
      {inbox && <a href={inbox.url} target="_blank" rel="noopener noreferrer" className={buttonClass({ className: 'mb-5 min-h-12 w-full' })}>Open {inbox.name}<ArrowUpRight size={18} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>}
      {outcome && <Notice tone={outcome.sent ? 'go' : 'stop'} role={outcome.sent ? 'status' : 'alert'} className="mb-5">{outcome.message}</Notice>}
      <div className="border-t border-line pt-4">
        <p className="text-[0.9375rem] text-mute">Nothing after a minute or two? It may be in your spam folder.</p>
        <div className="mt-2 -ml-4 flex flex-wrap">
          <Button variant="quiet" loading={sending} disabled={wait > 0} onClick={() => void resend()}>{wait > 0 ? <>Send it again in <span className="type-figure min-w-5">{wait}</span></> : 'Send it again'}</Button>
          <Button variant="quiet" onClick={onChange}>Use a different email</Button>
        </div>
      </div>
    </div>
  )
}
