import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, Panel } from '@/components/ui/Display'
import { Choices, Segmented } from '@/components/ui/Field'
import { creditPacks, jobFeatures, plans, POST_DAYS, singlePost, usd, type Billing, type CreditPackId, type PlanId } from '@/lib/plans'

export type Offer = 'single' | PlanId

function Rate({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-hair py-2.5">
      <dt className="text-[0.9375rem] text-mute">{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  )
}

/** One column of the rate sheet. Rows line up across plans because each column borrows the parent's rows. */
function Column({ name, tag, price, unit, note, action, posts, credits, support, highlighted }: {
  name: string
  tag?: ReactNode
  price: string
  unit: string
  note: string
  action: ReactNode
  posts: string
  credits: string
  support: string
  highlighted?: boolean
}) {
  return (
    <article className={cn('row-span-5 grid grid-rows-subgrid gap-0 px-5 pt-6 pb-4 transition-colors duration-700 sm:px-6', highlighted && 'bg-accent-50')}>
      <h3 className="type-heading flex min-h-7 items-center justify-between gap-3 text-lg">{name}{tag}</h3>
      <p className="mt-3 text-ink"><span key={price} className="type-figure inline-block animate-rise text-5xl">{price}</span><span className="ml-1.5 text-lg text-mute">{unit}</span></p>
      <p key={note} className="mt-2 animate-fade text-[0.9375rem] leading-relaxed text-mute">{note}</p>
      <div className="mt-5 mb-5 [&>*]:w-full">{action}</div>
      <dl>
        <Rate label="Live posts at once">{posts}</Rate>
        <Rate label="Each post runs">{POST_DAYS} days</Rate>
        <Rate label="Résumé credits">{credits}</Rate>
        <Rate label="Applicants and analytics">Included</Rate>
        <Rate label="Support">{support}</Rate>
      </dl>
    </article>
  )
}

export function BillingToggle({ billing, onBilling, className }: { billing: Billing; onBilling: (billing: Billing) => void; className?: string }) {
  return <Segmented label="Billing" value={billing} onChange={onBilling} className={className} options={[{ value: 'yearly', label: 'Yearly, save 10%' }, { value: 'monthly', label: 'Monthly' }]} />
}

/** The three ways to publish, side by side. The page decides what each button does. */
export function RateSheet({ billing, currentPlan, highlighted, action, header }: {
  billing: Billing
  currentPlan?: string | null
  highlighted?: Offer | null
  action: (offer: Offer) => ReactNode
  header?: ReactNode
}) {
  return (
    <Panel as="div" className="overflow-hidden">
      {header}
      <div className="grid divide-y divide-line lg:grid-cols-3 lg:grid-rows-[repeat(5,auto)] lg:divide-x lg:divide-y-0">
        <Column
          name={singlePost.name}
          price={usd(singlePost.price)}
          unit="once"
          note={`One job, live for ${POST_DAYS} days. No subscription.`}
          action={action('single')}
          posts="1"
          credits="None"
          support={singlePost.support}
          highlighted={highlighted === 'single'}
        />
        {(['enterprise', 'unlimited'] as const).map((id) => {
          const plan = plans[id]
          return (
            <Column
              key={id}
              name={plan.name}
              tag={currentPlan === id ? <Badge tone="go" dot>Your plan</Badge> : id === 'enterprise' ? <Badge tone="accent">Best value</Badge> : null}
              price={usd(plan[billing])}
              unit="a month"
              note={billing === 'yearly' ? `${usd(plan.yearlyTotal)} billed once a year. You save ${usd(plan.yearlySaving)}.` : `Billed monthly. That’s ${usd(plan.monthly * 12)} over a year.`}
              action={action(id)}
              posts={plan.livePosts === Infinity ? 'Unlimited' : String(plan.livePosts)}
              credits={`${plan.credits} a month`}
              support={plan.support}
              highlighted={highlighted === id}
            />
          )
        })}
      </div>
    </Panel>
  )
}

/** Every pack with its price in view, so the cheaper-by-the-dozen part is plain to see. */
export function PackChoices({ value, onChange }: { value: CreditPackId; onChange: (pack: CreditPackId) => void }) {
  return (
    <Choices label="Pack size" hideLabel value={value} onChange={onChange} options={creditPacks.map(({ id, credits, price }) => ({
      value: id,
      label: <span className="flex items-baseline gap-x-2.5 max-[22.5rem]:flex-col">{credits} credits <span className="type-label text-sm font-normal text-mute">{usd(Math.round((price / credits) * 100) / 100)} each</span></span>,
      aside: <span className="type-figure block text-lg leading-6 text-ink">{usd(price)}</span>,
    }))} />
  )
}

/** The two upgrades a post can have, with what each one does and costs. */
export function StandOut({ heading: Heading = 'h3', action }: { heading?: 'h3' | 'h4'; action: ReactNode }) {
  return (
    <Panel aria-label="Make a post stand out" className="flex flex-col">
      <div className="px-5 pt-5 pb-4 sm:px-6">
        <Heading className="type-heading text-lg">Make a post stand out</Heading>
        <p className="mt-1 max-w-md leading-relaxed">Works on free posts too. You’ll see how it looks in search before you pay.</p>
      </div>
      <div className="grid flex-1 divide-y divide-line border-y border-line">
        {(['featured', 'urgent'] as const).map((id) => {
          const feature = jobFeatures[id]
          return (
            <div key={id} className="flex items-center justify-between gap-6 px-5 py-3.5 sm:px-6">
              <div>
                <Badge tone="accent">{feature.name}</Badge>
                <p className="mt-1.5 max-w-sm leading-snug">{feature.about}</p>
              </div>
              <p className="shrink-0 text-right"><span className="type-figure block text-lg leading-6 text-ink">{usd(feature.price)}</span><span className="type-label text-sm text-mute">for {feature.days} days</span></p>
            </div>
          )
        })}
      </div>
      <div className="px-5 py-4 sm:px-6 [&>*]:w-full">{action}</div>
    </Panel>
  )
}

export function CreditPacks({ heading: Heading = 'h3', pack, onPack, pending, onBuy, highlighted, className }: {
  heading?: 'h3' | 'h4'
  pack: CreditPackId
  onPack: (pack: CreditPackId) => void
  pending: boolean
  onBuy: () => void
  highlighted?: boolean
  className?: string
}) {
  const chosen = creditPacks.find(({ id }) => id === pack) ?? creditPacks[1]
  return (
    <Panel aria-label="Résumé credits" className={cn('flex flex-col transition-colors duration-700', highlighted && 'bg-accent-50', className)}>
      <div className="flex-1 px-5 py-5 sm:px-6">
        <Heading className="type-heading text-lg">Résumé credits</Heading>
        <p className="mt-1 mb-4 max-w-md leading-relaxed">Searching is free. One credit shows you one person’s name, phone and email. Credits you buy never expire.</p>
        <PackChoices value={pack} onChange={onPack} />
      </div>
      <div className="border-t border-line px-5 py-4 sm:px-6">
        <Button variant="outline" className="w-full" loading={pending} onClick={onBuy}>Buy {chosen.credits} credits</Button>
      </div>
    </Panel>
  )
}
