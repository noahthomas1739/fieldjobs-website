'use client'

import type { ReactNode } from 'react'
import { Segmented } from '@/components/ui/Field'
import { cn } from '@/components/ui/cn'
import { useStoredState } from '@/hooks/useStoredState'
import { jobFacts, parsePay, payParts, SCHEDULES, scheduleFor, weeklyGross, type Job } from '@/lib/listings'

const dollars = (value: number) => (Math.round(value / 10) * 10).toLocaleString('en-US')

function WeeklyEstimate({ job }: { job: Job }) {
  const [schedule, setSchedule] = useStoredState<string>('fieldjobs:schedule', '6x10')
  const pay = parsePay(job.hourly_rate)
  if (!pay) return null
  const { hours } = scheduleFor(schedule)
  const low = weeklyGross(pay.min, hours)
  const high = weeklyGross(pay.max, hours)
  return (
    <div className="min-w-0">
      <p className="type-label text-[0.8125rem] text-mute">What a week pays</p>
      <p aria-live="polite" className="type-figure mt-0.5 text-xl text-ink">
        ${dollars(low)}{dollars(high) !== dollars(low) && `–${dollars(high)}`}
        <span className="ml-1.5 text-sm font-normal whitespace-nowrap text-mute">at {hours} hours</span>
      </p>
      <Segmented label="Work schedule, days by hours" options={SCHEDULES} value={schedule} onChange={setSchedule} className="mt-2.5" />
      <p className="mt-2 text-[0.8125rem] text-mute">Before tax, with time and a half after 40 hours.</p>
    </div>
  )
}

export function Rivets() {
  return ['top-2 left-2', 'top-2 right-2', 'bottom-2 left-2', 'right-2 bottom-2'].map((corner) => (
    <span key={corner} aria-hidden="true" className={cn('absolute size-1.5 rounded-full border border-brand-300 bg-white', corner)} />
  ))
}

function Fact({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0 border-t border-brand-100 px-5 py-3', className)}>
      <dt className="type-label text-[0.8125rem] text-mute">{label}</dt>
      <dd className="mt-0.5 font-medium text-ink wrap-anywhere">{children}</dd>
    </div>
  )
}

/** A job's ratings, laid out like the nameplate riveted to a piece of equipment. */
export function DataPlate({ job, experience, className }: { job: Job; experience?: string; className?: string }) {
  const pay = payParts(job.hourly_rate)
  const facts = [...jobFacts(job), ...(experience ? [{ label: 'Experience', value: experience }] : [])]
  const salary = job.salaryMin
    ? `$${job.salaryMin.toLocaleString('en-US')}${job.salaryMax && job.salaryMax > job.salaryMin ? `–${job.salaryMax.toLocaleString('en-US')}` : ''}`
    : null

  return (
    <div className={cn('relative rounded-lg border border-brand-300 bg-brand-50/50 py-2.5', className)}>
      <Rivets />
      <div className={cn('grid gap-x-8 gap-y-4 px-5 pt-2.5 pb-4', pay?.unit && !salary && '@xl:grid-cols-[auto_minmax(0,21rem)] @xl:justify-between')}>
        <div className="min-w-0">
          <p className="type-label text-[0.8125rem] text-mute">{salary ? 'Salary' : 'Pay'}</p>
          {salary ? (
            <>
              <p className="type-figure mt-0.5 text-3xl text-ink">{salary}<span className="ml-1 text-base font-normal whitespace-nowrap text-mute">a year</span></p>
              {pay && <p className="mt-1 text-sm text-mute">About {pay.amount} an hour</p>}
            </>
          ) : pay ? (
            <p className={cn('type-figure mt-0.5 text-ink', pay.unit ? 'text-4xl @xl:text-5xl' : 'text-2xl wrap-anywhere')}><span className={cn(pay.unit && 'whitespace-nowrap')}>{pay.amount}</span>{pay.unit && <span className="ml-1.5 text-lg font-normal tracking-normal whitespace-nowrap text-mute">an hour</span>}</p>
          ) : <p className="mt-0.5 text-lg font-medium text-ink">Not listed</p>}
        </div>
        {pay?.unit && !salary && <WeeklyEstimate job={job} />}
      </div>
      {facts.length > 0 && (
        <dl className="grid grid-cols-2 @lg:grid-cols-3">
          {facts.map((fact, index) => (
            // The last fact takes up any leftover columns, so its rule runs the full width.
            <Fact key={fact.label} label={fact.label} className={index === facts.length - 1 ? cn(facts.length % 2 === 1 && 'col-span-2', ['@lg:col-span-1', '@lg:col-span-3', '@lg:col-span-2'][facts.length % 3]) : ''}>{fact.value}</Fact>
          ))}
        </dl>
      )}
    </div>
  )
}
