import { Action, Copy, EmailLayout, SITE } from './Layout'

export const ApplicationRejectedEmail = ({ firstName, jobTitle, company }: { firstName: string; jobTitle: string; company: string }) => (
  <EmailLayout preview={`${jobTitle} at ${company}`} title="An update on your application" reason="You’re getting this because you applied for this job on FieldJobs.">
    <Copy>Hi {firstName},</Copy>
    <Copy>{company} has decided not to go ahead with your application for <strong>{jobTitle}</strong>. We know that’s not the news you wanted.</Copy>
    <Copy>Your details are saved, so the next application only takes a minute.</Copy>
    <Action href={SITE}>Find jobs</Action>
  </EmailLayout>
)
