'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { SaveBar, saveBarForm } from '@/components/dashboard/SaveBar'
import { SectionHeader } from '@/components/dashboard/Shell'
import { Button } from '@/components/ui/Button'
import { EmptyState, Panel, Skeleton } from '@/components/ui/Display'
import { fullUrl, TextField, Toggles } from '@/components/ui/Field'
import { toast } from '@/components/ui/Toast'
import { useValidation } from '@/components/ui/useValidation'
import type { Company } from '@/lib/employer'
import { errorText, request } from '@/lib/http'
import { INDUSTRIES, toIndustryId } from '@/lib/options'

function draftFrom(company: Company | null, fallbackName: string) {
  return {
    companyName: company?.company_name || fallbackName,
    website: company?.website ?? '',
    location: company?.location ?? '',
    firstName: company?.first_name ?? '',
    lastName: company?.last_name ?? '',
    phone: company?.phone ?? '',
    linkedinUrl: company?.linkedin_url ?? '',
    // Sign-up used a slightly different list, so older names are matched to ours.
    industries: [...new Set((company?.industries ?? []).map((value) => toIndustryId(value) ?? value))],
  }
}
type Draft = ReturnType<typeof draftFrom>

export function CompanyProfile({ userId, email, company, fallbackName, loading, error, onRetry, onSaved }: {
  userId: string
  email: string | undefined
  company: Company | null
  fallbackName: string
  loading: boolean
  error: string | null
  onRetry: () => void
  onSaved: (company: Company) => void
}) {
  const saved = useMemo(() => draftFrom(company, fallbackName), [company, fallbackName])
  const [draft, setDraft] = useState(saved)
  const [saving, setSaving] = useState(false)
  const { errors, validate, onInput } = useValidation()
  useEffect(() => setDraft(saved), [saved])

  const changed = JSON.stringify(draft) !== JSON.stringify(saved)
  const bind = (key: Exclude<keyof Draft, 'industries'>) => ({ name: key, value: draft[key], error: errors[key], onChange: (event: { target: { value: string } }) => setDraft({ ...draft, [key]: event.target.value }) })
  const bindUrl = (key: 'website' | 'linkedinUrl') => ({ ...bind(key), type: 'url', inputMode: 'url' as const, onBlur: () => setDraft((current) => ({ ...current, [key]: fullUrl(current[key]) })) })

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !validate(event.currentTarget)) return
    setSaving(true)
    try {
      const body = { ...draft, website: fullUrl(draft.website), linkedinUrl: fullUrl(draft.linkedinUrl) }
      const data = await request<{ profile: Company }>('/api/profile', { method: 'PUT', body: { userId, ...body } })
      onSaved(data.profile)
      toast('Company details saved')
    } catch (cause) {
      toast('Couldn’t save your details', { tone: 'error', detail: errorText(cause) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <SectionHeader title="Company">Your company name goes on each new post. Job seekers don’t see the rest.</SectionHeader>
      {loading ? (
        <Panel as="div" className="mt-6 grid gap-6 px-5 py-6 sm:grid-cols-2 sm:px-6"><div role="status" aria-label="Loading company details" className="hidden" />{[0, 1, 2, 3, 4, 5].map((field) => <div key={field}><Skeleton className="mb-2 h-4 w-24" /><Skeleton className="h-11" /></div>)}</Panel>
      ) : error && !company ? (
        <Panel as="div" className="mt-6"><EmptyState industry="electric-td" title="We couldn’t load your details" action={<Button onClick={onRetry}>Try again</Button>}>{error}</EmptyState></Panel>
      ) : (
        <form noValidate onSubmit={save} onInput={onInput} className={`mt-6 ${saveBarForm}`}>
          <Panel as="div" className="divide-y divide-line">
            <section className="px-5 py-6 sm:px-6">
              <h2 className="type-heading text-lg">The company</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <TextField label="Company name" {...bind('companyName')} autoComplete="organization" required data-required="Enter your company’s name" className="sm:col-span-2" />
                <TextField label="Website" optional {...bindUrl('website')} autoComplete="url" placeholder="example.com" />
                <TextField label="Location" optional {...bind('location')} placeholder="Chattanooga, TN" />
              </div>
              <Toggles label="Industries you hire for" options={INDUSTRIES.map(({ value, short }) => ({ value, label: short }))} value={draft.industries} onChange={(industries) => setDraft({ ...draft, industries })} className="mt-5" />
            </section>
            <section className="px-5 py-6 sm:px-6">
              <h2 className="type-heading text-lg">Who we should talk to</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <TextField label="First name" optional {...bind('firstName')} autoComplete="given-name" />
                <TextField label="Last name" optional {...bind('lastName')} autoComplete="family-name" />
                <TextField label="Phone" optional type="tel" {...bind('phone')} autoComplete="tel" />
                <TextField label="LinkedIn page" optional {...bindUrl('linkedinUrl')} placeholder="linkedin.com/company/…" />
                <TextField label="Account email" value={email ?? ''} disabled hint="You sign in with this, and new applicants are sent here." className="sm:col-span-2" />
              </div>
            </section>
          </Panel>
          <SaveBar changed={changed} saving={saving} onUndo={() => setDraft(saved)} />
        </form>
      )}
    </>
  )
}
