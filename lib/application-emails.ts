import { render } from '@react-email/render'
import { ApplicationRejectedEmail } from '@/emails/ApplicationRejected'
import { NewApplicationAlertEmail } from '@/emails/NewApplicationAlert'
import { sendEmail } from './email'
import { extractRecruiterEmail } from './extractRecruiterEmail'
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

const appliedDate = (date: Date) => date.toLocaleDateString('en-US', { dateStyle: 'long' })

export async function notifyRecruiter(listing: Listing, applicant: Applicant) {
  const to = listing.contact_email?.trim() || extractRecruiterEmail(listing.description || '')
  if (!to) return false

  const html = await render(NewApplicationAlertEmail({
    employerName: listing.company_name || 'there',
    applicantName: `${applicant.first_name} ${applicant.last_name}`,
    jobTitle: listing.title,
    appliedDate: appliedDate(new Date()),
    isAggregated: true,
    applicantEmail: applicant.email,
    applicantPhone: applicant.phone,
    classification: applicant.classification,
    originalPostingUrl: listing.external_url || undefined,
  }))
  const result = await sendEmail({
    to, replyTo: applicant.email, subject: `FieldJobs application: ${listing.title}`, html,
  })
  return result.success
}

export async function notifyEmployer(job: Job, application: Applicant & { applied_at: string }) {
  const { data: employer, error } = await createSupabaseAdminClient()
    .from('profiles')
    .select('first_name, last_name, email')
    .eq('id', job.employer_id)
    .single()

  if (error || !employer?.email) return false
  const html = await render(NewApplicationAlertEmail({
    employerName: [employer.first_name, employer.last_name].filter(Boolean).join(' ') || 'Employer',
    applicantName: `${application.first_name} ${application.last_name}`,
    jobTitle: job.title,
    appliedDate: appliedDate(new Date(application.applied_at)),
    dashboardUrl: `${process.env.NEXT_PUBLIC_BASE_URL || 'https://field-jobs.co'}/employer`,
  }))
  const result = await sendEmail({ to: employer.email, subject: `New Application: ${job.title}`, html })
  return result.success
}

export async function notifyRejection(job: Job, application: Applicant) {
  const html = await render(ApplicationRejectedEmail({
    applicantName: `${application.first_name} ${application.last_name}`,
    jobTitle: job.title,
    company: job.company,
  }))
  const result = await sendEmail({
    to: application.email, subject: `Application Update: ${job.title} at ${job.company}`, html,
  })
  return result.success
}
