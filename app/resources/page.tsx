import { ArrowRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Masthead } from '@/components/brand/Masthead'
import { CompareOffers } from '@/components/resources/CompareOffers'
import { textLink } from '@/components/ui/Button'
import { Questions } from '@/components/ui/Questions'

export const metadata: Metadata = {
  title: 'Resources',
  description: 'Work out what a field job pays for a week with overtime and per diem, compare two offers, and see what happens after you apply on FieldJobs.',
  alternates: { canonical: '/resources' },
}

const questions = [
  {
    question: 'What happens after I apply?',
    answer: 'The employer gets an email, and your details and résumé show up on their dashboard. When they shortlist you or plan an interview, you’ll see it on yours. If they go with someone else, we email you so you’re not left waiting.',
  },
  {
    question: 'Who can see my phone number and email?',
    answer: 'The employers you apply to. Others can come across your trade, level and location when they search résumés, but your surname, phone and email stay hidden until one of them uses a credit to get in touch.',
  },
  {
    question: 'Does it cost anything to find work here?',
    answer: 'No. Searching, applying, saving jobs and setting alerts are free. Employers pay to post.',
  },
  {
    question: 'Why do some listings come from other sites?',
    answer: 'We also list openings from places like USAJOBS, and say so on the listing. When it gives a contact, we send them your details. When it doesn’t, follow the link to the original and apply there.',
  },
  {
    question: 'How do I get found without applying?',
    answer: 'Add a résumé and your trade to your profile. Employers search by trade, level, skills and location, and can call or email you directly.',
  },
]

const next = [
  { href: '/?alerts=true', title: 'Get new jobs by email', detail: 'Say what to watch for, once.' },
  { href: '/dashboard?tab=profile', title: 'Fill in your profile', detail: 'Employers search it, and you apply faster.' },
  { href: '/employers', title: 'Hiring?', detail: 'Your first post is free for 90 days.' },
]

export default function ResourcesPage() {
  return (
    <>
      <Masthead title="Before you take the job" industry="construction">Work out what an offer really pays, and see what happens once you apply.</Masthead>
      <div className="mx-auto max-w-[88rem] px-4 sm:px-6 lg:px-8">
        <CompareOffers className="pt-10 sm:pt-16" />

        <section aria-labelledby="questions-title" className="grid gap-x-16 gap-y-5 pt-16 sm:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div>
            <h2 id="questions-title" className="type-title scroll-mt-6 text-[clamp(1.75rem,3.2vw,2.5rem)]">How applying works</h2>
            <p className="mt-2">Something else? <Link href="/contact" className={textLink}>Ask us</Link></p>
          </div>
          <Questions items={questions} />
        </section>

        <nav aria-label="Next steps" className="py-16 sm:py-24">
          <ul className="grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
            {next.map(({ href, title, detail }) => (
              <li key={href} className="grid bg-white">
                <Link href={href} className="group flex items-start justify-between gap-4 px-5 py-5 transition-colors sm:px-6 hover:bg-brand-50/50 focus-visible:-outline-offset-2">
                  <span>
                    <span className="type-heading block text-lg text-ink transition-colors group-hover:text-brand-800">{title}</span>
                    <span className="mt-0.5 block leading-relaxed text-mute">{detail}</span>
                  </span>
                  <ArrowRight size={20} aria-hidden="true" className="mt-1 shrink-0 text-control transition duration-200 group-hover:translate-x-0.5 group-hover:text-brand-700" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  )
}
