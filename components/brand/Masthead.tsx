import type { ReactNode } from 'react'
import { Horizon } from '@/components/brand/Horizon'
import type { IndustryId } from '@/lib/options'

/** Opens a page that isn't a landing page: what it's for, with the site standing off to one side. */
export function Masthead({ title, industry, children }: { title: string; industry: IndustryId; children?: ReactNode }) {
  return (
    <section aria-labelledby="page-title" className="on-dark relative isolate overflow-hidden bg-night text-white">
      <div className="mx-auto max-w-[88rem] px-4 pt-8 sm:px-6 sm:pt-14 lg:px-8 lg:pb-16">
        <h1 id="page-title" className="type-display max-w-2xl text-[clamp(2.375rem,4.6vw,3.75rem)] text-white">{title}</h1>
        {children && <p className="mt-3.5 max-w-xl text-[1.0625rem] leading-relaxed text-slate-300 sm:text-xl">{children}</p>}
      </div>
      {/* On wide screens it fades out just past the text column, wherever the page's margin puts that. */}
      <Horizon industry={industry} scale={0.9} className="mt-2 [--focus:50vw] lg:absolute lg:inset-x-0 lg:bottom-0 lg:-z-1 lg:mt-0 lg:[--focus:max(76vw,54rem)] lg:[mask-image:linear-gradient(to_right,transparent_max(38rem,50vw-6rem),black_max(52rem,50vw+8rem))]" />
    </section>
  )
}
