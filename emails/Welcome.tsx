import { Action, Copy, EmailLayout, SITE } from './Layout'

export const WelcomeEmail = ({ firstName }: { firstName: string }) => (
  <EmailLayout preview="Set up your profile once and applying takes a minute." title={firstName ? `Welcome, ${firstName}` : 'Welcome to FieldJobs'} reason="You’re getting this because you created a FieldJobs account.">
    <Copy>You’re in. FieldJobs is for contract and permanent field work in energy, construction, aerospace and data centers.</Copy>
    <Copy>Add your résumé, trade and phone number once. After that, applying takes a minute, and employers can find you too.</Copy>
    <Action href={`${SITE}/dashboard?tab=profile`}>Set up your profile</Action>
  </EmailLayout>
)
