import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Environment diagnostics',
  robots: { index: false, follow: false },
}

const checks = [
  ['Supabase URL', 'NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL],
  ['Supabase public key', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY],
  ['Stripe publishable key', 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY],
]

export default function TestEnv() {
  return (
    <section className="bg-gray-50 px-4 py-10 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl sm:text-3xl">Environment diagnostics</h1>
        <p className="mt-2 text-sm text-gray-600">Checks whether the public settings needed for sign-in and payments are set.</p>
        <dl className="mt-6 divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white px-4 sm:px-6">
          {checks.map(([label, name, value]) => (
            <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-4">
              <dt className="min-w-0 font-medium text-gray-900">
                {label}
                <code className="mt-1 block text-xs font-normal text-gray-600 [overflow-wrap:anywhere]">{name}</code>
              </dt>
              <dd className={`rounded-full px-2.5 py-1 text-xs font-medium ${value ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-900'}`}>
                {value ? 'Configured' : 'Missing'}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
