import { Action, Copy, EmailLayout, SITE } from './Layout'

export const PostEndingEmail = ({ jobTitle, when }: { jobTitle: string; when: string }) => (
  <EmailLayout preview="After that it leaves search." title={`Your post ends ${when}`} reason="You’re getting this because you posted a job on FieldJobs.">
    <Copy><strong>{jobTitle}</strong> leaves search after that. Your applicants stay in your dashboard.</Copy>
    <Action href={`${SITE}/employer?tab=jobs`}>See your posts</Action>
  </EmailLayout>
)
