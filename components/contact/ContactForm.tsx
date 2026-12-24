'use client'

import { ArrowRight, Mail } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button, ButtonLink, buttonClass } from '@/components/ui/Button'
import { Notice, Panel, SuccessMark } from '@/components/ui/Display'
import { Pick, TextArea, TextField } from '@/components/ui/Field'
import { useValidation } from '@/components/ui/useValidation'
import { useArrival } from '@/hooks/useArrival'
import { useAuth } from '@/hooks/useAuth'
import { accountTypeOf } from '@/lib/account'
import { EMPLOYER_EMAIL, SUPPORT_EMAIL } from '@/lib/contact'
import { errorText, request } from '@/lib/http'

type TopicId = 'question' | 'broken' | 'account' | 'post' | 'partner' | 'other'
type Topic = {
  id: TopicId
  label: string
  /** The subject our inbox is sorted by. /api/contact picks the address from it. */
  subject: string
  inbox: string
  ask: string
  hint?: string
  /** Things people can sort out themselves without waiting for us. */
  quicker?: (employer: boolean) => readonly (readonly [label: string, href: string])[]
}

const topics: readonly Topic[] = [
  {
    id: 'question', label: 'A question', subject: 'General Inquiry', inbox: SUPPORT_EMAIL, ask: 'What would you like to know?',
    quicker: (employer) => (employer
      ? [['Prices and what’s included', '/employers#plans'], ['Questions employers ask', '/employers#questions-title']]
      : [['What happens after you apply', '/resources#questions-title'], ['Prices for employers', '/employers#plans']]),
  },
  {
    id: 'broken', label: 'Something isn’t working', subject: 'Technical Support', inbox: SUPPORT_EMAIL,
    ask: 'What were you doing, and what happened instead?', hint: 'If you can, include the page it happened on.',
  },
  {
    id: 'account', label: 'My account', subject: 'Account Problem', inbox: SUPPORT_EMAIL,
    ask: 'What do you need changed or fixed?', hint: 'We’ll never ask for your password, so leave it out.',
    quicker: (employer) => [['Reset your password', '/auth/forgot-password'], ['Change your details', employer ? '/employer?tab=profile' : '/dashboard?tab=profile']],
  },
  {
    id: 'post', label: 'A job post', subject: 'Job Posting Issue', inbox: EMPLOYER_EMAIL,
    ask: 'Which post is it, and what’s wrong?', hint: 'The job title and company are enough for us to find it.',
    quicker: () => [['Edit or take down a post', '/employer?tab=jobs'], ['Change or cancel your plan', '/employer?tab=billing']],
  },
  { id: 'partner', label: 'Working together', subject: 'Partnership Opportunity', inbox: EMPLOYER_EMAIL, ask: 'Who are you with, and what do you have in mind?' },
  { id: 'other', label: 'Something else', subject: 'Other', inbox: SUPPORT_EMAIL, ask: 'What’s going on?' },
]

export function ContactForm() {
  const { user } = useAuth()
  const [topicId, setTopicId] = useState<TopicId>('question')
  const [form, setForm] = useState({ name: '', email: '', message: '', honeypot: '' })
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  const [sentTo, setSentTo] = useState('')
  const { errors, validate, onInput } = useValidation()
  const done = useRef<HTMLHeadingElement>(null)
  const topic = topics.find(({ id }) => id === topicId) ?? topics[0]
  const quicker = topic.quicker?.(accountTypeOf(user) === 'employer') ?? []
  const set = (changes: Partial<typeof form>) => setForm((current) => ({ ...current, ...changes }))

  // Other pages can link here with the subject already chosen.
  useArrival(['about'], ({ about }) => setTopicId((current) => topics.find(({ id }) => id === about)?.id ?? current))

  useEffect(() => {
    if (!user) return
    const { first_name, last_name } = user.user_metadata ?? {}
    setForm((current) => ({
      ...current,
      name: current.name || [first_name, last_name].filter(Boolean).join(' '),
      email: current.email || user.email || '',
    }))
  }, [user])

  useEffect(() => { if (sentTo) done.current?.focus() }, [sentTo])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || !validate(event.currentTarget)) return
    setPending(true)
    setFailure('')
    const email = form.email.trim()
    try {
      await request('/api/contact', { body: { ...form, name: form.name.trim(), email, message: form.message.trim(), subject: topic.subject } })
      setSentTo(email)
      set({ message: '' })
    } catch (cause) {
      setFailure(errorText(cause))
    } finally {
      setPending(false)
    }
  }

  if (sentTo) {
    return (
      <Panel as="div" className="animate-rise px-5 py-10 sm:px-8 sm:py-14">
        <SuccessMark />
        <h2 ref={done} tabIndex={-1} className="type-title mt-5 text-2xl">Message sent</h2>
        <p className="mt-2 max-w-md text-lg leading-relaxed wrap-anywhere">We’ll reply to <strong className="font-semibold text-ink">{sentTo}</strong>.</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href="/">Find jobs</ButtonLink>
          <Button variant="outline" onClick={() => setSentTo('')}>Send another</Button>
        </div>
      </Panel>
    )
  }

  return (
    <Panel as="div" className="px-5 py-6 sm:px-8 sm:py-8">
      <form noValidate onSubmit={submit} onInput={onInput}>
        <Pick label="What’s it about?" options={topics.map(({ id, label }) => ({ value: id, label }))} value={topicId} onChange={setTopicId} />

        <div aria-live="polite">
          {quicker.length > 0 && (
            <div key={topicId} className="mt-4 animate-rise rounded-lg bg-brand-50 px-4 pt-3 pb-1.5">
              <p className="text-sm font-medium text-brand-900">This might be quicker</p>
              <ul className="flex flex-wrap gap-x-6">
                {quicker.map(([label, href]) => (
                  <li key={href}>
                    <Link href={href} className="group inline-flex min-h-11 items-center gap-1.5 rounded font-medium text-brand-700 transition-colors hover:text-brand-900">
                      {label}<ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <TextArea className="mt-6" label={topic.ask} hint={topic.hint} name="message" rows={6} value={form.message} onChange={(event) => set({ message: event.target.value })} required data-required="Write a message first" error={errors.message} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextField label="Your name" name="name" value={form.name} onChange={(event) => set({ name: event.target.value })} autoComplete="name" required data-required="Enter your name" error={errors.name} />
          <TextField label="Email to reply to" type="email" name="email" value={form.email} onChange={(event) => set({ email: event.target.value })} autoComplete="email" autoCapitalize="none" spellCheck={false} required data-required="Enter your email" error={errors.email} />
        </div>
        {/* Only bots fill this in. */}
        <input type="text" name="honeypot" value={form.honeypot} onChange={(event) => set({ honeypot: event.target.value })} hidden tabIndex={-1} autoComplete="off" />

        {failure && (
          <Notice tone="stop" role="alert" className="mt-5 animate-rise">
            <p>{failure}</p>
            <a href={`mailto:${topic.inbox}?subject=${encodeURIComponent(topic.subject)}&body=${encodeURIComponent(form.message)}`} className={buttonClass({ variant: 'outline', size: 'sm', className: 'mt-2.5' })}>
              <Mail size={16} aria-hidden="true" />Send it from your email instead
            </a>
          </Notice>
        )}
        <Button type="submit" variant="accent" size="lg" loading={pending} className="mt-6 w-full sm:w-auto">Send message</Button>
      </form>
    </Panel>
  )
}
