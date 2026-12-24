import type { Metadata } from 'next'
import { Masthead } from '@/components/brand/Masthead'
import { ContactForm } from '@/components/contact/ContactForm'
import { textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { EMPLOYER_EMAIL, PRIVACY_EMAIL, SUPPORT_EMAIL } from '@/lib/contact'

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Questions about jobs, your account or hiring on FieldJobs? Send us a message.',
  alternates: { canonical: '/contact' },
}

const addresses = [
  { who: 'Looking for work', email: SUPPORT_EMAIL },
  { who: 'Hiring', email: EMPLOYER_EMAIL },
  { who: 'Your data and privacy', email: PRIVACY_EMAIL },
]

export default function ContactPage() {
  return (
    <>
      <Masthead title="Contact us" industry="electric-td">Tell us what’s going on. We’ll write back to the email you give us.</Masthead>
      <div className="mx-auto grid max-w-[88rem] grid-cols-[minmax(0,1fr)] items-start gap-x-16 gap-y-10 px-4 py-6 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,46rem)_minmax(0,1fr)] lg:px-8">
        <ContactForm />
        <section aria-labelledby="email-title" className="lg:pt-8">
          <h2 id="email-title" className="type-heading text-lg">Rather use your own email?</h2>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            {addresses.map(({ who, email }) => (
              <div key={email} className="py-3">
                <dt className="text-[0.9375rem] text-mute">{who}</dt>
                <dd><a href={`mailto:${email}`} className={cn(textLink, 'inline-flex min-h-11 items-center wrap-anywhere')}>{email}</a></dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  )
}
