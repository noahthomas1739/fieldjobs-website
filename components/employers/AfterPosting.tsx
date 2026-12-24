import { Check, LockKeyhole } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/components/ui/cn'
import { Initials } from '@/components/ui/Display'

/* Small, still versions of the real screens. The people and numbers are made up, and the page says so. */

function Applicant() {
  return (
    <div className="w-full max-w-sm rounded-xl border border-line bg-white p-4 shadow-float">
      <div className="flex items-center gap-3">
        <Initials name="Dana Whitlock" />
        <div className="min-w-0">
          <p className="font-semibold text-ink">Dana Whitlock</p>
          <p className="type-label text-sm text-mute">10–15 years · (555) 010-0117</p>
        </div>
      </div>
      <div className="mt-3.5 grid grid-cols-4 rounded-lg bg-hair p-1 text-center text-[0.8125rem] font-medium text-mute">
        <span className="py-1.5">New</span>
        <span className="rounded-md bg-white py-1.5 text-ink shadow-[0_1px_3px_rgb(15_23_42/0.18)]">Shortlist</span>
        <span className="py-1.5">Interview</span>
        <span className="py-1.5">Pass</span>
      </div>
    </div>
  )
}

function Progress() {
  const steps = ['Applied', 'Shortlisted', 'Interview']
  return (
    <div className="w-full max-w-sm rounded-xl border border-line bg-white p-4 shadow-float">
      <p className="font-semibold text-ink">Senior Health Physics Technician</p>
      <p className="type-label text-sm text-mute">What Dana sees</p>
      <ol className="mt-4 grid grid-cols-3">
        {steps.map((step, index) => (
          <li key={step} className="relative">
            {index > 0 && <span className={cn('absolute top-2.5 right-1/2 left-[-50%] h-0.5', index < 2 ? 'bg-go-600' : 'bg-line')} />}
            <span className={cn('relative z-1 mx-auto grid size-5.5 place-items-center rounded-full', index < 2 ? 'bg-go-600 text-white' : 'border-2 border-line bg-white')}>{index < 2 && <Check size={13} strokeWidth={3} />}</span>
            <span className={cn('mt-1.5 block text-center text-[0.8125rem] font-medium', index < 2 ? 'text-ink' : 'text-mute')}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Numbers() {
  const posts = [{ name: 'Certified pipe welder, 6G', views: 412, applied: 31 }, { name: 'Turbine mechanic, nights', views: 268, applied: 12 }, { name: 'High-voltage lineman', views: 190, applied: 17 }]
  return (
    <div className="w-full max-w-sm space-y-3 rounded-xl border border-line bg-white p-4 shadow-float">
      {posts.map(({ name, views, applied }) => (
        <div key={name}>
          <p className="flex items-baseline justify-between gap-4 text-sm"><span className="truncate font-medium text-ink">{name}</span><span className="type-label shrink-0 text-mute">{applied} of {views} applied</span></p>
          <div className="mt-1.5 h-2.5 rounded-sm bg-brand-100" style={{ width: `${(views / 412) * 100}%` }}><div className="h-full rounded-sm bg-brand-600" style={{ width: `${(applied / views) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  )
}

function Resume() {
  return (
    <div className="w-full max-w-sm rounded-xl border border-line bg-white p-4 shadow-float">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-ink">Turbine mechanic</p>
          <p className="type-label text-sm text-mute">Senior · Knoxville, TN</p>
        </div>
        <span className="grid size-9 place-items-center rounded-lg bg-brand-50 text-brand-700"><LockKeyhole size={17} /></span>
      </div>
      <div className="mt-3.5 flex items-center justify-between gap-4 rounded-lg bg-paper px-3 py-2.5">
        <span className="flex gap-2">{['w-20', 'w-24'].map((width) => <span key={width} className={cn('h-2.5 rounded-full bg-line', width)} />)}</span>
        <span className="text-sm font-semibold text-brand-700">Unlock, 1 credit</span>
      </div>
    </div>
  )
}

function Part({ title, children, picture }: { title: string; children: ReactNode; picture: ReactNode }) {
  return (
    <li className="flex flex-col bg-white">
      <div aria-hidden="true" className="grid h-56 place-items-center bg-[radial-gradient(var(--color-line)_1px,transparent_1px)] bg-size-[16px_16px] bg-center px-5 sm:px-6">{picture}</div>
      <div className="px-5 pt-5 pb-7 sm:px-6">
        <h3 className="type-heading text-lg">{title}</h3>
        <p className="mt-1 max-w-md leading-relaxed">{children}</p>
      </div>
    </li>
  )
}

export function AfterPosting() {
  return (
    <section aria-labelledby="after-title" className="mx-auto max-w-[88rem] px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
      <h2 id="after-title" className="type-title text-[clamp(1.75rem,3.2vw,2.5rem)]">What happens after you post</h2>
      <p className="mt-2 text-lg text-mute">The people and numbers shown here are examples.</p>
      <ul className="mt-7 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-2">
        <Part title="People apply with a phone number" picture={<Applicant />}>Every application comes with a name, email, phone number and level of experience. Open the résumé right beside it.</Part>
        <Part title="You decide, and they find out" picture={<Progress />}>Applicants see where they stand on their own dashboard. Anyone you pass on gets an email, so nobody is left waiting.</Part>
        <Part title="You see which posts are working" picture={<Numbers />}>Views, applications and the share of people who applied, for each post.</Part>
        <Part title="Or you go and find them" picture={<Resume />}>Search résumés by trade, location and level. One credit shows you one person’s contact details.</Part>
      </ul>
    </section>
  )
}
