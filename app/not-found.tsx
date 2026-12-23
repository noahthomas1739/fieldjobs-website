import type { Metadata } from 'next'
import Link from 'next/link'
import { Horizon } from '@/components/brand/Horizon'
import { buttonClass } from '@/components/ui/Button'

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } }

/** Staked out, signed, and waiting for somebody to build on it. */
function EmptyLot() {
  return (
    <>
      <path pathLength={1} d="M14,0 V-17 M196,0 V-17" />
      <path pathLength={1} className="fine" d="M14,-17 l10,3 -10,4 M196,-17 l-10,3 10,4" />
      <path className="hidden-line" d="M14,-8 H64 M146,-8 H196" />
      <path pathLength={1} d="M76,0 V-88 M134,0 V-88" />
      <path pathLength={1} className="fine" d="M76,-22 L134,-48 M134,-22 L76,-48" />
      {/* The other structures are see-through; a sign has to hide its own posts to be readable. */}
      <rect pathLength={1} className="fill-night" x={58} y={-88} width={94} height={42} rx={3} />
      <text className="lamp" x={105} y={-57.500} textAnchor="middle" fontSize={29} style={{ fontStretch: '122%', fontWeight: 660, letterSpacing: '-0.01em' }}>404</text>
    </>
  )
}

export default function NotFound() {
  return (
    <section aria-labelledby="page-title" className="on-dark flex min-h-[calc(100dvh-8rem)] flex-col overflow-hidden bg-night text-white">
      <div className="mx-auto w-full max-w-2xl px-4 pt-12 text-center sm:px-6 sm:pt-20">
        <h1 id="page-title" className="type-display text-[clamp(2.5rem,6.4vw,5rem)] text-white">Nothing’s built here.</h1>
        <p className="mx-auto mt-4 max-w-lg text-[1.0625rem] leading-relaxed text-slate-300 sm:text-xl">This page has moved, or it was never here. The jobs are still where you left them.</p>
        <form action="/" role="search" className="mx-auto mt-7 flex max-w-lg gap-2 rounded-xl bg-white p-1.5 shadow-float [--ring:var(--color-brand-600)]">
          <input type="search" name="q" aria-label="Search jobs" placeholder="Trade, company or skill" enterKeyHint="search" className="min-h-11 w-full min-w-0 rounded-lg px-3.5 text-base text-ink outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-brand-600)]" />
          <button type="submit" className={buttonClass({ variant: 'accent' })}>Find jobs</button>
        </form>
        <p className="mt-4 text-[0.9375rem] text-slate-300">
          Followed a link from us? <Link href="/contact?about=broken" className="inline-flex min-h-11 items-center font-medium text-white underline decoration-slate-500 underline-offset-4 transition-colors hover:decoration-white">Tell us about it</Link>
        </p>
      </div>
      <Horizon lot={{ width: 210, drawing: <EmptyLot /> }} className="mt-auto pt-8 [--focus:50vw]" />
    </section>
  )
}
