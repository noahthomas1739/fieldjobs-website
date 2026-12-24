'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { SaveBar, saveBarForm } from '@/components/dashboard/SaveBar'
import { SectionHeader } from '@/components/dashboard/Shell'
import { CandidateCard } from '@/components/employer/CandidateCard'
import { ResumeField } from '@/components/jobs/ResumeField'
import { Button, textLink } from '@/components/ui/Button'
import { EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import { SelectField, TagsField, TextArea, TextField, Toggles } from '@/components/ui/Field'
import { toast } from '@/components/ui/Toast'
import { useValidation } from '@/components/ui/useValidation'
import { errorText, request } from '@/lib/http'
import { INDUSTRIES, SEEKER_LEVELS, toIndustryId, toLevel } from '@/lib/options'
import { skillList, type Profile } from '@/lib/seeker'

function draftFrom(profile: Profile | null, name: { first: string; last: string }) {
  return {
    firstName: name.first,
    lastName: name.last,
    phone: profile?.phone ?? '',
    location: profile?.location ?? '',
    specialization: profile?.specialization ?? '',
    classification: toLevel(profile?.classification),
    bio: profile?.bio ?? '',
    skills: skillList(profile?.skills),
    industries: [...new Set((profile?.industries ?? []).map((value) => toIndustryId(value) ?? value))],
  }
}
type Draft = ReturnType<typeof draftFrom>

export function ProfileForm({ userId, email, profile, name, focus, loading, error, onRetry, onSaved }: {
  userId: string
  email: string | undefined
  profile: Profile | null
  name: { first: string; last: string }
  /** The field someone came here to fill in. */
  focus: string | null
  loading: boolean
  error: string | null
  onRetry: () => void
  onSaved: (profile: Profile) => void
}) {
  const saved = useMemo(() => draftFrom(profile, name), [profile, name.first, name.last])
  const [draft, setDraft] = useState(saved)
  const [saving, setSaving] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const { errors, validate, onInput } = useValidation()
  useEffect(() => setDraft(saved), [saved])

  useEffect(() => {
    if (!focus || loading) return
    const field = form.current?.querySelector<HTMLElement>(`[name="${CSS.escape(focus)}"]`)
    field?.scrollIntoView({ block: 'center' })
    field?.focus({ preventScroll: true })
  }, [focus, loading])

  const changed = JSON.stringify(draft) !== JSON.stringify(saved)
  const bind = (key: Exclude<keyof Draft, 'skills' | 'industries'>) => ({ name: key, value: draft[key], error: errors[key], onChange: (event: { target: { value: string } }) => setDraft({ ...draft, [key]: event.target.value }) })

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !validate(event.currentTarget)) return
    setSaving(true)
    try {
      const data = await request<{ profile: Profile }>('/api/profile', { method: 'PUT', body: { userId, ...draft } })
      onSaved(data.profile)
      toast('Profile saved')
    } catch (cause) {
      toast('Couldn’t save your profile', { tone: 'error', detail: errorText(cause) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <SectionHeader title="Profile">This fills in your applications and is how employers find you in résumé search.</SectionHeader>
      {loading ? (
        <Panel as="div" className="mt-6 grid gap-6 px-5 py-6 sm:grid-cols-2 sm:px-6"><div role="status" aria-label="Loading your profile" className="hidden" />{[0, 1, 2, 3, 4, 5].map((field) => <div key={field}><Skeleton className="mb-2 h-4 w-24" /><Skeleton className="h-11" /></div>)}</Panel>
      ) : error && !profile ? (
        <Panel as="div" className="mt-6"><EmptyState industry="electric-td" title="We couldn’t load your profile" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState></Panel>
      ) : (
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
          <form ref={form} noValidate onSubmit={save} onInput={onInput} className={saveBarForm}>
            <Panel as="div" className="divide-y divide-line">
              <section className="px-5 py-6 sm:px-6">
                <h2 className="type-heading text-lg">Résumé</h2>
                <ResumeField userId={userId} url={profile?.resume_url} onUploaded={(resume_url) => onSaved({ ...profile, resume_url })} className="mt-3" />
              </section>
              <section className="px-5 py-6 sm:px-6">
                <h2 className="type-heading text-lg">Your work</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <TextField label="Trade or specialty" {...bind('specialization')} placeholder="Health physics technician" />
                  <SelectField label="Experience" {...bind('classification')} placeholder="Choose one" options={SEEKER_LEVELS} />
                  <TagsField label="Skills and certifications" optional value={draft.skills} onChange={(skills) => setDraft({ ...draft, skills })} placeholder="NRRPT, OSHA 30, 6G" hint="Press Enter after each one. Employers search by these." className="sm:col-span-2" />
                  <TextArea label="About you" optional {...bind('bio')} className="sm:col-span-2" placeholder="The kind of sites you’ve worked, what you’re good at, and when you’re free." />
                </div>
                <Toggles label="Industries" options={INDUSTRIES.map(({ value, short }) => ({ value, label: short }))} value={draft.industries} onChange={(industries) => setDraft({ ...draft, industries })} className="mt-5" />
              </section>
              <section className="px-5 py-6 sm:px-6">
                <h2 className="type-heading text-lg">How to reach you</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <TextField label="First name" {...bind('firstName')} autoComplete="given-name" required data-required="Enter your first name" />
                  <TextField label="Last name" {...bind('lastName')} autoComplete="family-name" required data-required="Enter your last name" />
                  <TextField label="Phone" type="tel" {...bind('phone')} autoComplete="tel" />
                  <TextField label="Based in" {...bind('location')} placeholder="Knoxville, TN" />
                  <TextField label="Account email" value={email ?? ''} disabled className="sm:col-span-2" hint={<>You sign in with this. <Link href="/auth/forgot-password" className={textLink}>Change your password</Link></>} />
                </div>
              </section>
            </Panel>
            <SaveBar changed={changed} saving={saving} onUndo={() => setDraft(saved)} />
          </form>

          <section aria-labelledby="preview-title" className="xl:sticky xl:top-8">
            <h2 id="preview-title" className="text-sm font-semibold text-ink">What employers see in search</h2>
            <Panel as="div" className="mt-2.5 overflow-hidden">
              <CandidateCard
                className="p-5"
                person={{ id: userId, first_name: draft.firstName || 'Your name', last_initial: draft.firstName && (draft.lastName.trim()[0]?.toUpperCase() ?? ''), title: draft.specialization || 'Your trade', classification: draft.classification, location: draft.location, summary: draft.bio, skills: draft.skills, updated_at: null, contact: null }}
              >
                <p className="text-sm leading-relaxed text-mute">Your surname, phone and email stay hidden until an employer unlocks them.</p>
              </CandidateCard>
            </Panel>
            {!profile?.resume_url && <p className="mt-3 text-[0.9375rem] leading-relaxed text-mute">You’re not in search yet. Add a résumé and you will be.</p>}
          </section>
        </div>
      )}
    </>
  )
}
