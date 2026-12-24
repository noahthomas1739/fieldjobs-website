import type { Metadata } from 'next'
import { AfterPosting } from '@/components/employers/AfterPosting'
import { Pricing } from '@/components/employers/Pricing'
import { StartListing } from '@/components/employers/StartListing'
import { textLink } from '@/components/ui/Button'
import { Questions } from '@/components/ui/Questions'
import { EMPLOYER_EMAIL } from '@/lib/contact'
import { FREE_POST_DAYS, POST_DAYS } from '@/lib/plans'
import { faqJsonLd } from '@/lib/seo-schema'

export const metadata: Metadata = {
  title: 'Post a Job or Choose Your Plan',
  description: `Hire welders, linemen, technicians and engineers for field work. Your first job post is free for ${FREE_POST_DAYS} days, with no credit card.`,
  alternates: { canonical: '/employers' },
}

const questions = [
  {
    question: 'What happens when my free post ends?',
    answer: `It comes down after ${FREE_POST_DAYS} days and nothing is charged. To keep hiring, buy a single post or choose a plan.`,
  },
  {
    question: 'How does a résumé credit work?',
    answer: 'You can search and read about people’s trade, level and location without spending anything. Use a credit when you want someone’s name, phone and email. You keep access to anyone you’ve unlocked.',
  },
  {
    question: 'Can I change or cancel my plan?',
    answer: 'Yes, from Billing in your dashboard. Moving up starts right away. Moving down or canceling takes effect at the end of the period you’ve already paid for.',
  },
  {
    question: 'How long does a post stay up?',
    answer: `${POST_DAYS} days for a paid post and ${FREE_POST_DAYS} for your free one. You can edit it or take it down at any time.`,
  },
  {
    question: 'Who can see my post?',
    answer: 'Anyone. People can search and read every listing without an account, and they sign in when they’re ready to apply.',
  },
]

export default function EmployersPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(questions)) }} />
      <StartListing />
      <AfterPosting />
      <Pricing />
      <section aria-labelledby="questions-title" className="mx-auto grid max-w-[88rem] gap-x-16 gap-y-5 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:px-8">
        <div>
          <h2 id="questions-title" className="type-title text-[clamp(1.75rem,3.2vw,2.5rem)]">Questions</h2>
          <p className="mt-2">Something else? <a href={`mailto:${EMPLOYER_EMAIL}`} className={textLink}>{EMPLOYER_EMAIL}</a></p>
        </div>
        <Questions items={questions} />
      </section>
    </>
  )
}
