import { Action, Copy, EmailLayout, Facts, TextLink } from './Layout'

type NewApplicationAlertProps = {
  applicantName: string
  jobTitle: string
  appliedDate: string
}

/** For employers with a FieldJobs account. Contact details stay in the dashboard. */
export const NewApplicationAlertEmail = ({ applicantName, jobTitle, appliedDate, applicationUrl }: NewApplicationAlertProps & { applicationUrl: string }) => (
  <EmailLayout preview={`${jobTitle}. Everything they sent is in your dashboard.`} title={`${applicantName} applied`} reason="You’re getting this because you posted a job on FieldJobs.">
    <Copy>There’s a new applicant for one of your jobs. Everything they sent is in your dashboard.</Copy>
    <Facts rows={[['Job', jobTitle], ['Applied', appliedDate]]} />
    <Action href={applicationUrl}>See the application</Action>
  </EmailLayout>
)

/** For the contact on a listing we gathered from elsewhere, who has no dashboard to open. */
export const OutsideApplicationAlertEmail = ({ applicantName, jobTitle, appliedDate, email, phone, experience, listingUrl }: NewApplicationAlertProps & {
  email: string
  phone: string
  experience?: string
  listingUrl?: string
}) => (
  <EmailLayout preview={`${jobTitle}. Reply to this email to reach them.`} title={`${applicantName} applied through FieldJobs`} reason="You’re getting this because your address is on this job listing.">
    <Copy>They found your listing on FieldJobs, a job board for field and industrial work. Reply to this email and it goes straight to them.</Copy>
    <Facts
      rows={[
        ['Job', listingUrl ? <TextLink key="listing" href={listingUrl}>{jobTitle}</TextLink> : jobTitle],
        ['Email', <TextLink key="email" href={`mailto:${email}`}>{email}</TextLink>],
        ['Phone', <TextLink key="phone" href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</TextLink>],
        ...(experience ? [['Experience', experience] as const] : []),
        ['Applied', appliedDate],
      ]}
    />
    <Copy>There’s no résumé attached, so ask for one when you write back.</Copy>
  </EmailLayout>
)
