'use client'

import { LockKeyhole, MapPin, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { CandidateCard, type Candidate, type Contact } from '@/components/employer/CandidateCard'
import { Button, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import { Segmented, SelectField, TextField } from '@/components/ui/Field'
import { toast } from '@/components/ui/Toast'
import { useLast } from '@/hooks/useLast'
import { useResource } from '@/hooks/useResource'
import { errorText, request } from '@/lib/http'
import { SEEKER_LEVELS } from '@/lib/options'
import { plural } from '@/lib/text'
import { writeUrl } from '@/lib/url'

const LIMIT = 50

type Query = { keywords: string; location: string; level: string; unlocked: boolean }

const searchUrl = ({ keywords, location, level, unlocked }: Query) =>
  `/api/resume-search?${new URLSearchParams({ keywords: keywords.trim(), location: location.trim(), classification: level, ...(unlocked && { unlocked: 'true' }) })}`

export function ResumeSearch({ userId, params, credits, creditsFailed, onCredits, onBuy }: {
  userId: string
  params: URLSearchParams
  /** Null until the balance is known. */
  credits: number | null
  creditsFailed: boolean
  /** The balance after spending one. */
  onCredits: (remaining: number) => void
  onBuy: () => void
}) {
  const [query, setQuery] = useState<Query>({ keywords: params.get('q') ?? '', location: params.get('location') ?? '', level: params.get('level') ?? '', unlocked: params.get('unlocked') === '1' })
  // What has been searched for. It follows the typing, once that pauses.
  const [asked, setAsked] = useState(query)
  const [unlocking, setUnlocking] = useState<string | null>(null)
  const { keywords, location, level, unlocked } = query
  const narrowed = !!(keywords.trim() || location.trim() || level)

  const results = useResource<{ profiles: Candidate[] }>(searchUrl(asked))
  // The last people found stay up until the new ones arrive.
  const people = useLast(results.data)?.profiles ?? null
  const failure = results.data ? null : results.error
  const searching = asked !== query || results.loading

  useEffect(() => {
    if (asked === query) return
    const timer = setTimeout(() => setAsked(query), 280)
    return () => clearTimeout(timer)
  }, [asked, query])

  useEffect(() => writeUrl((next) => {
    for (const [key, value] of [['q', asked.keywords.trim()], ['location', asked.location.trim()], ['level', asked.level], ['unlocked', asked.unlocked ? '1' : '']]) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
  }), [asked])

  async function unlock(person: Candidate) {
    if (credits === 0) return onBuy()
    if (unlocking) return
    setUnlocking(person.id)
    try {
      const data = await request<{ contact: Contact; creditsRemaining: number }>('/api/unlock-profile', { body: { profileId: person.id, userId } })
      results.change(({ profiles }) => ({ profiles: profiles.map((row) => (row.id === person.id ? { ...row, contact: data.contact } : row)) }))
      onCredits(data.creditsRemaining)
    } catch (error) {
      toast('Couldn’t unlock that profile', { tone: 'error', detail: errorText(error) })
    } finally {
      setUnlocking(null)
    }
  }

  const clear = () => setQuery({ keywords: '', location: '', level: '', unlocked })

  return (
    <>
      <SectionHeader
        title="Résumé search"
        action={(
          <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-white py-1.5 pr-1.5 pl-4">
            {credits === null ? (creditsFailed ? <p className="text-[0.9375rem] text-mute">Résumé credits</p> : <Skeleton className="h-5 w-20" />) : <p><span key={credits} className="type-figure inline-block animate-rise text-lg text-ink">{credits.toLocaleString('en-US')}</span> <span className="text-[0.9375rem] text-mute">{credits === 1 ? 'credit' : 'credits'} left</span></p>}
            <Button variant="quiet" size="sm" onClick={onBuy}>Get more</Button>
          </div>
        )}
      >
        Searching is free. One credit shows you someone’s name, phone and email for good.
      </SectionHeader>

      <Panel as="div" className="mt-6">
        <form role="search" onSubmit={(event) => event.preventDefault()} className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <TextField label="Trade, skill or certification" type="search" lead={<Search size={17} />} className="sm:col-span-2 xl:col-span-1" value={keywords} onChange={(event) => setQuery({ ...query, keywords: event.target.value })} placeholder="relay testing" />
          <TextField label="Location" type="search" lead={<MapPin size={17} />} value={location} onChange={(event) => setQuery({ ...query, location: event.target.value })} placeholder="City or state" />
          <SelectField label="Experience" value={level} onChange={(event) => setQuery({ ...query, level: event.target.value })} placeholder="Any level" options={SEEKER_LEVELS} />
        </form>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line px-5 py-3 sm:px-6">
          <Segmented label="Who to show" value={unlocked ? 'unlocked' : 'all'} onChange={(value) => setQuery({ ...query, unlocked: value === 'unlocked' })} options={[{ value: 'all', label: 'Everyone' }, { value: 'unlocked', label: 'Unlocked' }]} className="w-56 max-sm:w-full" />
          <p aria-live="polite" className="text-[0.9375rem] text-mute">
            {failure ? '' : people === null ? 'Looking…' : people.length >= LIMIT ? `Showing the ${LIMIT} most recently active. Narrow it down to see others.` : plural(people.length, 'person', 'people')}
          </p>
          {narrowed && <button type="button" onClick={clear} className={cn(textLink, 'min-h-11 animate-fade text-[0.9375rem]')}>Clear search</button>}
        </div>

        <div aria-busy={searching} className={cn('border-t border-line transition-opacity duration-200', searching && people && 'opacity-50')}>
          {failure ? (
            <EmptyState compact industry="electric-td" title="Search didn’t work" action={<Button onClick={() => void results.reload()}>Try again</Button>}>{failure}</EmptyState>
          ) : people === null ? (
            <div className="divide-y divide-hair">{[0, 1, 2].map((row) => <div key={row} className="flex gap-4 px-5 py-5 sm:px-6"><Skeleton className="size-10" /><div className="flex-1"><Skeleton className="h-5 w-2/5" /><Skeleton className="mt-2.5 h-4 w-1/3" /><Skeleton className="mt-4 h-4 w-4/5" /></div></div>)}</div>
          ) : people.length ? (
            <ul className="divide-y divide-hair">
              {people.map((person, index) => (
                <li key={person.id} className="animate-rise" style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}>
                  <CandidateCard person={person} className="px-5 py-5 sm:px-6">
                    <Button variant="outline" size="sm" className="w-full" loading={unlocking === person.id} onClick={() => void unlock(person)}><LockKeyhole size={15} aria-hidden="true" />{credits === 0 ? 'Get credits to unlock' : 'Unlock for 1 credit'}</Button>
                  </CandidateCard>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              industry="aerospace"
              title={unlocked && !narrowed ? 'You haven’t unlocked anyone yet' : 'Nobody matches that yet'}
              action={narrowed ? <Button variant="outline" onClick={clear}>Clear search</Button> : unlocked && <Button variant="outline" onClick={() => setQuery({ ...query, unlocked: false })}>Show everyone</Button>}
            >
              {unlocked && !narrowed ? 'When you do, they’ll be kept here so you can find them again.' : 'Try one broader word, like “turbine” or “6G”, or a state instead of a city.'}
            </EmptyState>
          )}
        </div>
      </Panel>
    </>
  )
}
