import Link from 'next/link'

export default function NotFound() {
  return (
    <section className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <h1 className="text-3xl sm:text-4xl">Page not found</h1>
      <p className="mt-3 max-w-lg text-body">The link may be out of date. Browse current jobs or contact us if you need help finding a page.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-md bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700">Find jobs</Link>
        <Link href="/contact" className="inline-flex min-h-11 items-center rounded px-2 font-medium text-brand-700 underline underline-offset-4">Contact us</Link>
      </div>
    </section>
  )
}
