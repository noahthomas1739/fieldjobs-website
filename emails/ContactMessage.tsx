import { Copy, EmailLayout, Facts, Quote, TextLink } from './Layout'

/** Goes to our own inbox. */
export const ContactMessageEmail = ({ name, email, subject, message }: { name: string; email: string; subject: string; message: string }) => (
  <EmailLayout preview={message.slice(0, 120)} title={subject} reason="Sent from the contact form.">
    <Facts rows={[['From', name], ['Email', <TextLink key="email" href={`mailto:${email}`}>{email}</TextLink>]]} />
    <Quote>{message}</Quote>
    <Copy>Reply to this email to write back to {name}.</Copy>
  </EmailLayout>
)
