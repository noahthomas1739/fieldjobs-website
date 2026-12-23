import type { ReactNode } from 'react'
import { Contents } from './Contents'

export type LegalSection = { id: string; title: string; body: ReactNode }

/** A long document set for reading: one measure, numbered sections, and a list of them that keeps your place. */
export function LegalPage({ title, updated, sections }: { title: string; updated: string; sections: readonly LegalSection[] }) {
  return (
    <div className="mx-auto max-w-[88rem] px-4 pt-10 pb-16 sm:px-6 sm:pt-16 sm:pb-24 lg:grid lg:grid-cols-[17rem_minmax(0,42rem)] lg:gap-x-16 lg:px-8 xl:gap-x-28">
      <header className="lg:col-start-2">
        <h1 className="type-title text-[clamp(2.25rem,4.4vw,3.25rem)]">{title}</h1>
        <p className="mt-2 text-lg text-mute">Last updated {updated}</p>
      </header>
      <div className="mt-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-2">
        <Contents sections={sections.map(({ id, title: name }) => ({ id, title: name }))} />
      </div>
      <article className="mt-10 space-y-10 text-[1.0625rem] leading-[1.7] wrap-anywhere lg:col-start-2 lg:mt-12">
        {sections.map(({ id, title: name, body }, index) => (
          <section key={id} aria-labelledby={id} className="border-t border-line pt-7">
            <h2 id={id} tabIndex={-1} className="type-heading scroll-mt-6 text-[1.375rem]">{index + 1}. {name}</h2>
            <div className="mt-3 space-y-3.5 [&_a]:font-medium [&_a]:text-brand-700 [&_a]:underline [&_a]:decoration-brand-300 [&_a]:underline-offset-4 [&_a]:transition-colors hover:[&_a]:decoration-brand-700 [&_h3]:type-heading [&_h3]:pt-3 [&_h3]:text-lg [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ul]:marker:text-control">
              {body}
            </div>
          </section>
        ))}
      </article>
    </div>
  )
}
