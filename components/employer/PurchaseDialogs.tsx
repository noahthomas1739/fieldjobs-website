'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { PackChoices } from '@/components/employers/RateSheet'
import { JobSummary } from '@/components/jobs/JobRow'
import { ActionButton } from '@/components/ui/ActionButton'
import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, Notice } from '@/components/ui/Display'
import { Choices, Segmented } from '@/components/ui/Field'
import { Dialog } from '@/components/ui/Overlay'
import type { useCheckout } from '@/hooks/useCheckout'
import { useLast } from '@/hooks/useLast'
import type { Purchase } from '@/lib/checkout'
import { daysLeft } from '@/lib/employer'
import { isUrgent, type Job } from '@/lib/listings'
import { jobFeatures, plans, POST_DAYS, singlePost, usd, type Billing, type CreditPackId, type JobFeature, type PlanId } from '@/lib/plans'
import { plural } from '@/lib/text'

type Checkout = ReturnType<typeof useCheckout>

const Price = ({ children, unit }: { children: ReactNode; unit: string }) => (
  <><span className="type-figure block text-lg leading-6 text-ink">{children}</span><span className="type-label text-[0.8125rem] text-mute">{unit}</span></>
)

/** Shows how a post would look with each upgrade before anyone pays for it. */
export function BoostDialog({ boost, planned, onRenew, onClose, checkout }: {
  boost: { job: Job; feature: JobFeature } | null
  /** Plan subscribers can restart a post's clock. */
  planned: boolean
  onRenew: (job: Job) => Promise<void>
  onClose: () => void
  checkout: Checkout
}) {
  const shown = useLast(boost)
  const [feature, setFeature] = useState<JobFeature>('featured')
  useEffect(() => { if (boost) setFeature(boost.feature) }, [boost?.job.id, boost?.feature])
  if (!shown) return null

  const { job } = shown
  const owned = { featured: !!job.isFeatured, urgent: isUrgent(job) }
  const featured = owned.featured || feature === 'featured'
  const urgent = owned.urgent || feature === 'urgent'
  const { name, days } = jobFeatures[feature]
  const left = daysLeft(job)
  const cutShort = !owned[feature] && left !== null && left < days
  return (
    <Dialog
      open={!!boost}
      onClose={onClose}
      title="Make this post stand out"
      description={job.title}
      footer={<Button variant="accent" className="w-full" disabled={owned[feature]} loading={checkout.pending === 'feature'} onClick={() => void checkout.buy({ kind: 'feature', feature, jobId: job.id })}>{owned[feature] ? `Already ${name.toLowerCase()}` : `Continue to checkout, ${usd(jobFeatures[feature].price)}`}</Button>}
    >
      <div className="rounded-xl bg-paper p-1.5">
        <p className="type-label px-2.5 pt-1 pb-1.5 text-[0.8125rem] text-mute">In search, it will look like this</p>
        <JobSummary
          job={job}
          title={job.title}
          className={cn('rounded-lg border border-line px-4 py-3.5 transition-colors duration-300', featured ? 'bg-accent-50' : 'bg-white')}
          badges={<>{featured && <Badge tone="accent">Featured</Badge>}{urgent && <Badge tone="accent">Urgent</Badge>}</>}
        />
      </div>
      <div className="mt-5">
        <Choices
          label="Upgrade"
          hideLabel
          value={feature}
          onChange={setFeature}
          options={(['featured', 'urgent'] as const).map((id) => ({
            value: id,
            label: jobFeatures[id].name,
            detail: owned[id] ? 'This post already has it.' : jobFeatures[id].about,
            aside: <Price unit={`for ${jobFeatures[id].days} days`}>{usd(jobFeatures[id].price)}</Price>,
          }))}
        />
      </div>
      {cutShort && (
        <Notice tone="accent" role="status" className="mt-4 animate-rise">
          <p>{left > 0 ? `This post has ${plural(left, 'day')} left` : 'This post ends today'}, and {name} stops when it does. You’d get {left > 0 ? `${left} of the ${days} days` : 'less than a day'}.</p>
          {planned && !job.isFreeJob && <ActionButton size="sm" variant="outline" onAction={() => onRenew(job)} className="mt-2.5">Renew it for {POST_DAYS} days first</ActionButton>}
        </Notice>
      )}
    </Dialog>
  )
}

/** Shown when there is no room to publish. The draft waits in this browser meanwhile. */
export function PublishDialog({ open, onClose, checkout, plan, overdue, onUpgrade, onFix, fixing }: {
  open: boolean
  onClose: () => void
  checkout: Checkout
  /** The plan this account is already on, if any. */
  plan: string | null
  /** The plan is there, but its last payment failed. */
  overdue: boolean
  onUpgrade: () => void
  onFix: () => void
  fixing: boolean
}) {
  const [billing, setBilling] = useState<Billing>('yearly')
  const [picked, setChoice] = useState<'card' | 'single' | PlanId | null>(null)
  const choice = picked ?? (overdue ? 'card' : 'single')
  const canUpgrade = plan === 'enterprise' && !overdue
  const planOption = (id: PlanId) => ({
    value: id,
    label: plans[id].name,
    detail: `${plans[id].livePosts === Infinity ? 'Unlimited live posts' : `${plans[id].livePosts} live posts`} and ${plans[id].credits} résumé credits a month${billing === 'yearly' && !canUpgrade ? `. ${usd(plans[id].yearlyTotal)} billed once a year` : ''}.`,
    aside: <Price unit="a month">{usd(plans[id][billing])}</Price>,
  })
  const options = [
    ...(overdue ? [{ value: 'card' as const, label: 'Update your card', detail: 'Your plan can publish again as soon as the payment goes through.' }] : []),
    { value: 'single' as const, label: plan ? 'One more post' : 'One post', detail: `This job, live for ${POST_DAYS} days. No subscription.`, aside: <Price unit="once">{usd(singlePost.price)}</Price> },
    ...(plan ? (canUpgrade ? [planOption('unlimited')] : []) : [planOption('enterprise'), planOption('unlimited')]),
  ]

  function proceed() {
    if (choice === 'card') return onFix()
    if (choice === 'single') return void checkout.buy({ kind: 'single' })
    if (plan) return onUpgrade()
    const purchase: Purchase = { kind: 'plan', plan: choice, billing }
    void checkout.buy(purchase)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={overdue ? 'Your last payment didn’t go through' : 'Choose how to publish'}
      description={overdue ? 'Your plan can’t publish until it does.' : plan ? 'All the posts in your plan are live right now.' : 'Pay for this post, or keep several live all year.'}
      footer={(
        <>
          <Button variant="accent" className="w-full" loading={!!checkout.pending || fixing} onClick={proceed}>{choice === 'card' ? 'Update your card' : plan && choice !== 'single' ? `See what changes with ${plans[choice].name}` : 'Continue to checkout'}</Button>
          <p className="mt-2.5 text-center text-sm text-mute">Your draft stays here. Publish it when you’re back.</p>
        </>
      )}
    >
      {!plan && <Segmented label="Billing" value={billing} onChange={setBilling} className="mb-4" options={[{ value: 'yearly', label: 'Yearly, save 10%' }, { value: 'monthly', label: 'Monthly' }]} />}
      <Choices label="Ways to publish" hideLabel options={options} value={choice} onChange={setChoice} />
    </Dialog>
  )
}

export function CreditsDialog({ open, onClose, checkout }: { open: boolean; onClose: () => void; checkout: Checkout }) {
  const [pack, setPack] = useState<CreditPackId>('medium')
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Get résumé credits"
      description="One credit shows you one person’s contact details. Credits you buy never expire."
      footer={<Button variant="accent" className="w-full" loading={!!checkout.pending} onClick={() => void checkout.buy({ kind: 'credits', pack })}>Continue to checkout</Button>}
    >
      <PackChoices value={pack} onChange={setPack} />
    </Dialog>
  )
}
