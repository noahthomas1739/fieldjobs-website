import { render } from '@react-email/render'
import { ApplicationRejectedEmail } from '@/emails/ApplicationRejected'
import { NewApplicationAlertEmail, OutsideApplicationAlertEmail } from '@/emails/NewApplicationAlert'
import { SITE } from '@/emails/Layout'
import { sendEmail } from './email'
import { extractRecruiterEmail } from './extractRecruiterEmail'
import { experienceLabel } from './options'
import { createSupabaseAdminClient } from './supabase-server'

type Applicant = {
  first_name: string
  last_name: string
  email: string
  phone: string
  classification: string
}

type Job = { title: string; company: string; employer_id: string }
type Listing = {
  title: string
  company_name: string
  contact_email: string | null
  description: string | null
  external_url: string | null
}

/** On one line, because it also goes in the subject. */
const fullName = ({ first_name, last_name }: Applicant) => `${first_name} ${last_name}`.replace(/\s+/g, ' ').trim()
const appliedDate = (date: Date) => date.toLocaleDateString('en-US', { dateStyle: 'long' })

export async function notifyRecruiter(listing: Listing, applicant: Applicant) {
  const to = listing.contact_email?.trim() || extractRecruiterEmail(listing.description || '')
  if (!to) return false

  const applicantName = fullName(applicant)
  const html = await render(OutsideApplicationAlertEmail({
    applicantName,
    jobTitle: listing.title,
    appliedDate: appliedDate(new Date()),
    email: applicant.email,
    phone: applicant.phone,
    experience: applicant.classification ? experienceLabel(applicant.classification) : undefined,
    listingUrl: listing.external_url || undefined,
  }))
  const result = await sendEmail({
    to, replyTo: applicant.email, subject: `${applicantName} applied for ${listing.title}`, html,
  })
  return result.success
}

export async function notifyEmployer(job: Job, application: Applicant & { id: string | number; applied_at: string }) {
  const { data: employer, error } = await createSupabaseAdminClient()
    .from('profiles')
    .select('email')
    .eq('id', job.employer_id)
    .single()

  if (error || !employer?.email) return false
  const applicantName = fullName(application)
  const html = await render(NewApplicationAlertEmail({
    applicantName,
    jobTitle: job.title,
    appliedDate: appliedDate(new Date(application.applied_at)),
    applicationUrl: `${process.env.NEXT_PUBLIC_BASE_URL || SITE}/employer?tab=applications&applicant=${application.id}`,
  }))
  const result = await sendEmail({ to: employer.email, subject: `${applicantName} applied for ${job.title}`, html })
  return result.success
}

export async function notifyRejection(job: Job, application: Applicant) {
  const html = await render(ApplicationRejectedEmail({
    firstName: application.first_name,
    jobTitle: job.title,
    company: job.company,
  }))
  const result = await sendEmail({
    to: application.email, subject: `Your application for ${job.title}`, html,
  })
  return result.success
}
