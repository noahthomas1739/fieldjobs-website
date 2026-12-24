'use client'

import { useState } from 'react'
import { Rivets } from '@/components/jobs/DataPlate'
import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Panel } from '@/components/ui/Display'
import { Segmented, TextField } from '@/components/ui/Field'
import { useStoredState } from '@/hooks/useStoredState'
import { SCHEDULES, scheduleFor, weekOf } from '@/lib/listings'
import { usd } from '@/lib/plans'

type Offer = { rate: string; perDiem: string; schedule: string }
type Comparison = { offers: Offer[]; everyDay: boolean }
type Part = 'regular' | 'overtime' | 'perDiem'

const names = ['Offer A', 'Offer B']
const examples: Comparison = { offers: [{ rate: '48', perDiem: '120', schedule: '6x10' }, { rate: '58', perDiem: '', schedule: '5x8' }], everyDay: false }
const blank: Comparison = { offers: [{ rate: '', perDiem: '', schedule: '6x10' }, { rate: '', perDiem: '', schedule: '6x10' }], everyDay: false }

const parts: readonly { id: Part; label: string; color: string }[] = [
  { id: 'regular', label: 'First 40 hours', color: 'bg-brand-700' },
  { id: 'overtime', label: 'Overtime', color: 'bg-brand-400' },
  { id: 'perDiem', label: 'Per diem', color: 'bg-accent-500' },
]

const amount = (text: string) => Number(text.replace(/[^\d.]/g, '')) || 0
const dollars = (value: number) => usd(Math.round(value))

function weekFor({ rate, perDiem, schedule }: Offer, everyDay: boolean) {
  const { days, hours } = scheduleFor(schedule)
  const pay: Record<Part, number> = { ...weekOf(amount(rate), hours), perDiem: amount(perDiem) * (everyDay ? 7 : days) }
  const total = pay.regular + pay.overtime + pay.perDiem
  return { ...pay, hours, total, perHour: total / hours }
}
type Week = ReturnType<typeof weekFor>

/** The answer in a sentence: which pays more, by how much, and for how much more work. */
function verdict([a, b]: Week[]) {
  if (!a.regular || !b.regular) return null
  const gap = Math.round(a.total) - Math.round(b.total)
  const [name, more, less] = gap > 0 || (!gap && a.hours > b.hours) ? [names[0], a, b] : [names[1], b, a]
  const hours = more.hours - less.hours
  if (!gap) return hours ? `Both pay the same each week, but ${name} takes ${hours} more hours.` : 'Both pay the same each week.'
  return `${name} pays ${dollars(Math.abs(gap))} more a week, for ${hours > 0 ? `${hours} more hours` : hours < 0 ? `${-hours} fewer hours` : 'the same hours'}.`
}

export function CompareOffers({ className }: { className?: string }) {
  const [comparison, setComparison] = useStoredState('fieldjobs:offers', examples)
  /** The part of the pay being pointed at, in the bars or in the table. */
  const [part, setPart] = useState<Part | null>(null)
  const { offers, everyDay } = comparison
  const weeks = offers.map((offer) => weekFor(offer, everyDay))
  const most = Math.max(...weeks.map(({ total }) => total), 1)
  const answer = verdict(weeks)
  const change = (index: number, changes: Partial<Offer>) =>
    setComparison({ ...comparison, offers: offers.map((offer, i) => (i === index ? { ...offer, ...changes } : offer)) })
  const point = (id: Part) => ({ onMouseEnter: () => setPart(id), onMouseLeave: () => setPart(null) })

  return (
    <section aria-labelledby="compare-title" className={className}>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div>
          <h2 id="compare-title" className="type-title text-[clamp(1.75rem,3.2vw,2.5rem)]">Compare two offers</h2>
          <p className="mt-2 text-lg text-mute">{comparison === examples ? 'A lower rate can still be the bigger check. These are example numbers, so type over them.' : 'A lower rate can still be the bigger check.'}</p>
        </div>
        {comparison !== examples && <Button variant="quiet" onClick={() => setComparison(blank)} className="-mx-4 animate-fade">Clear the numbers</Button>}
      </div>

      <Panel as="div" className="mt-6 grid grid-cols-[minmax(0,1fr)] overflow-hidden lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
        <div className="lg:border-r lg:border-line">
          {offers.map((offer, index) => (
            <div key={names[index]} role="group" aria-labelledby={`offer-${index}`} className="border-b border-line px-5 pt-4 pb-5 sm:px-6">
              <div className="flex items-baseline justify-between gap-4">
                <h3 id={`offer-${index}`} className="type-heading text-lg">{names[index]}</h3>
                <p className="type-figure text-lg text-ink">{dollars(weeks[index].total)}<span className="type-label ml-1.5 text-sm text-mute">a week</span></p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <TextField label="Hourly rate" lead="$" inputMode="decimal" autoComplete="off" value={offer.rate} onChange={(event) => change(index, { rate: event.target.value.replace(/^\$/, '') })} />
                <TextField label="Per diem a day" lead="$" inputMode="decimal" autoComplete="off" placeholder="0" value={offer.perDiem} onChange={(event) => change(index, { perDiem: event.target.value.replace(/^\$/, '') })} />
              </div>
              <Segmented label={`${names[index]} schedule, days by hours`} options={SCHEDULES} value={offer.schedule} onChange={(schedule) => change(index, { schedule })} className="mt-3" />
            </div>
          ))}
          <div className="px-5 pt-4 pb-5 sm:px-6">
            <p aria-hidden="true" className="mb-1.5 text-sm font-medium text-ink">Per diem is paid for</p>
            <Segmented label="Per diem is paid for" options={[{ value: 'worked', label: 'Days worked' }, { value: 'all', label: 'All 7 days' }]} value={everyDay ? 'all' : 'worked'} onChange={(value) => setComparison({ ...comparison, everyDay: value === 'all' })} />
            <p className="mt-4 text-sm leading-relaxed text-mute">Overtime is counted as time and a half after 40 hours a week. Some states and contracts count it by the day, so check yours.</p>
          </div>
        </div>

        <div className="p-3 sm:p-5">
          <div className="relative h-full rounded-lg border border-brand-300 bg-brand-50/50 px-5 py-6 sm:px-8 sm:py-8">
            <Rivets />
            <div aria-live="polite" className="min-h-24">
              <p className="type-title text-[clamp(1.375rem,2.4vw,1.875rem)] text-ink">{answer ?? 'Enter an hourly rate for both offers to compare them.'}</p>
              {answer && <p className="mt-2 text-lg">That’s {usd(Math.round(weeks[0].perHour))} for each hour on site with {names[0]}, and {usd(Math.round(weeks[1].perHour))} with {names[1]}.</p>}
            </div>

            <div aria-hidden="true" className="mt-6 space-y-3">
              {weeks.map((week, index) => (
                <div key={names[index]}>
                  <p className="type-label text-sm text-mute">{names[index]}</p>
                  <div className="mt-1 flex items-center">
                    {parts.map(({ id, color }, i) => (
                      <span
                        key={id}
                        {...point(id)}
                        className={cn(
                          'h-6 border-transparent bg-clip-padding transition-[width,opacity,border-radius] duration-500 ease-out', color,
                          i > 0 && week[id] > 0 && 'border-l-2',
                          parts.slice(i + 1).every((later) => !week[later.id]) && 'rounded-r',
                          part && part !== id && 'opacity-30',
                        )}
                        style={{ width: `calc((100% - 5.5rem) * ${week[id] / most})` }}
                      />
                    ))}
                    <span className="type-figure pl-2 text-ink">{dollars(week.total)}</span>
                  </div>
                </div>
              ))}
            </div>

            <table className="mt-7 w-full text-left text-[0.9375rem]">
              <caption className="sr-only">What each offer pays for a week, before tax</caption>
              <thead>
                <tr className="type-label text-sm text-mute">
                  <td />
                  {names.map((name) => <th key={name} scope="col" className="w-[24%] pb-2 text-right font-medium">{name}</th>)}
                </tr>
              </thead>
              <tbody>
                {parts.map(({ id, label, color }) => (
                  <tr key={id} {...point(id)} className={cn('border-t border-brand-100 transition-colors', part === id && 'bg-brand-50')}>
                    <th scope="row" className="py-2.5 pr-3 font-medium text-ink"><span aria-hidden="true" className={cn('mr-2.5 inline-block size-3 rounded-[3px]', color)} />{label}</th>
                    {weeks.map((week, index) => <td key={names[index]} className="type-figure text-right font-normal text-ink">{week[id] ? dollars(week[id]) : <span className="text-mute">None</span>}</td>)}
                  </tr>
                ))}
                <tr className="border-t-2 border-brand-300">
                  <th scope="row" className="py-2.5 pr-3 font-semibold text-ink">A week, before tax</th>
                  {weeks.map((week, index) => <td key={names[index]} className="type-figure text-right text-ink">{dollars(week.total)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </Panel>
    </section>
  )
}
