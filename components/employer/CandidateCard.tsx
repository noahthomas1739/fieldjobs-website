import { Mail, Phone } from 'lucide-react'
import type { ReactNode } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Initials } from '@/components/ui/Display'
import { agoText, postedDays } from '@/lib/listings'
import { experienceShort } from '@/lib/options'
import { dotted } from '@/lib/text'

export type Contact = { first_name?: string | null; last_name?: string | null; email?: string | null; phone?: string | null }
export type Candidate = {
  id: string
  first_name?: string | null
  last_initial: string
  title: string
  classification: string
  location: string
  summary: string
  skills: string[]
  updated_at?: string | null
  /** Null until this employer has unlocked them. */
  contact: Contact | null
}

/** Someone in résumé search. `children` stands where their contact details will be. */
export function CandidateCard({ person, children, className }: { person: Candidate; children: ReactNode; className?: string }) {
  const { contact } = person
  const first = contact?.first_name || person.first_name || 'This person'
  const name = contact ? [contact.first_name, contact.last_name].filter(Boolean).join(' ') || contact.email || first : `${first}${person.last_initial ? ` ${person.last_initial}.` : ''}`
  const facts = [experienceShort(person.classification), person.location, person.updated_at && `Updated ${agoText(postedDays({ created_at: person.updated_at })).toLowerCase()}`]
  return (
    <article className={cn('@container', className)}>
      <div className="grid gap-x-8 gap-y-4 @3xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="flex min-w-0 gap-4">
          <Initials name={`${first} ${contact?.last_name || person.last_initial}`} className={cn('transition-colors duration-500 @max-md:hidden', contact && 'bg-go-50 text-go-700')} />
          <div className="min-w-0">
            <h2 className="type-heading text-lg wrap-anywhere">{person.title || 'Field professional'}</h2>
            <p className="type-label mt-0.5 text-[0.9375rem] text-mute wrap-anywhere">{dotted(facts)}</p>
            {person.summary && <p className="mt-2 max-w-[62ch] leading-relaxed wrap-anywhere">{person.summary}</p>}
            {person.skills.length > 0 && (
              <ul aria-label="Skills" className="mt-3 flex flex-wrap gap-1.5">
                {person.skills.slice(0, 8).map((skill) => <li key={skill} className="type-label rounded-md bg-hair px-2 py-0.5 text-sm text-body wrap-anywhere">{skill}</li>)}
                {person.skills.length > 8 && <li className="type-label px-1 py-0.5 text-sm text-mute">{person.skills.length - 8} more</li>}
              </ul>
            )}
          </div>
        </div>

        <div aria-live="polite" className="self-start rounded-lg bg-paper p-3.5">
          <p className={cn('font-semibold text-ink wrap-anywhere', contact && 'animate-rise')}>{name}</p>
          {contact ? (
            <div className="mt-2.5 grid gap-2">
              {contact.phone && <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className={buttonClass({ variant: 'outline', size: 'sm', className: 'animate-rise justify-start [animation-delay:60ms]' })}><Phone size={16} aria-hidden="true" />{contact.phone}</a>}
              {contact.email && <a href={`mailto:${contact.email}?subject=${encodeURIComponent('Work that might suit you')}&body=${encodeURIComponent(`Hi ${first},\n\n`)}`} className={buttonClass({ variant: 'outline', size: 'sm', className: 'min-w-0 animate-rise justify-start [animation-delay:120ms]' })}><Mail size={16} aria-hidden="true" className="shrink-0" /><span className="truncate">{contact.email}</span></a>}
              {!contact.phone && !contact.email && <p className="text-sm text-mute">They haven’t added a phone number or email.</p>}
            </div>
          ) : (
            <>
              <div aria-hidden="true" className="mt-2.5 mb-3.5 grid gap-1.5"><span className="h-2.5 w-28 rounded-full bg-line" /><span className="h-2.5 w-40 max-w-full rounded-full bg-line" /></div>
              {children}
            </>
          )}
        </div>
      </div>
    </article>
  )
}
