'use client'

import { ArrowRight, ArrowUpRight, CreditCard } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SectionHeader } from '@/components/dashboard/Shell'
import { BillingToggle, CreditPacks, RateSheet, StandOut } from '@/components/employers/RateSheet'
import { Button, textLink } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { Badge, EmptyState, Meter, Notice, Panel, Skeleton } from '@/components/ui/Display'
import { useConfirm } from '@/components/ui/Confirm'
import { Dialog } from '@/components/ui/Overlay'
import { toast } from '@/components/ui/Toast'
import { useBillingPortal } from '@/hooks/useBillingPortal'
import type { useCheckout } from '@/hooks/useCheckout'
import { useLast } from '@/hooks/useLast'
import { useResource } from '@/hooks/useResource'
import { purchaseKey, type Purchase } from '@/lib/checkout'
import { EMPLOYER_EMAIL } from '@/lib/contact'
import { isCurrentPlan, isOverdue, isUnlimited, type Account } from '@/lib/employer'
import { errorText, request, RequestError } from '@/lib/http'
import { planName, plans, usd, type Billing as Interval, type CreditPackId, type PlanId } from '@/lib/plans'
import { longDate, plural } from '@/lib/text'

const priceIds: Record<PlanId, Record<Interval, string | undefined>> = {
  enterprise: { yearly: process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_PRICE_ID, monthly: process.env.NEXT_PUBLIC_STRIPE_ENTERPRISE_MONTHLY_PRICE_ID },
  unlimited: { yearly: process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_PRICE_ID, monthly: process.env.NEXT_PUBLIC_STRIPE_UNLIMITED_MONTHLY_PRICE_ID },
}

/** Read from the length of the billing period, because the stored price is the yearly one either way. */
function intervalOf(account: Account | null): Interval | null {
  const { current_period_start: start, current_period_end: end } = account?.subscription ?? {}
  if (!start || !end) return null
  return Date.parse(end) - Date.parse(start) > 45 * 86_400_000 ? 'yearly' : 'monthly'
}

const rateText = (plan: PlanId, interval: Interval) => (interval === 'yearly' ? `${usd(plans[plan].yearlyTotal)} a year` : `${usd(plans[plan].monthly)} a month`)
const postsText = (plan: PlanId) => (plans[plan].livePosts === Infinity ? 'Unlimited' : String(plans[plan].livePosts))

type Payment = { id: string; date: string; amount: number; status: 'paid' | 'unpaid'; description: string; url: string | null }
/** `incomplete` is set when some of it couldn't be looked up. */
type PaymentHistory = { billingHistory: Payment[]; incomplete: boolean }
type Scheduled = { id: string | number; currentPlan: string; newPlan: string; effectiveDate: string }

function Payments({ userId }: { userId: string }) {
  const [history, setHistory] = useState<PaymentHistory | null>(null)
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    setLoading(true)
    try {
      setHistory(await request<PaymentHistory>('/api/stripe/manage-subscription', { body: { action: 'get_billing_history', userId } }))
    } catch {
      setHistory({ billingHistory: [], incomplete: true })
    } finally {
      setLoading(false)
    }
  }, [userId])
  useEffect(() => void load(), [load])
  const { billingHistory: payments = [], incomplete } = history ?? {}

  return (
    <Panel aria-labelledby="payments-title" className="mt-5 overflow-hidden">
      <h2 id="payments-title" className="type-heading px-5 pt-5 text-lg sm:px-6">Payments</h2>
      {loading ? (
        <div role="status" aria-label="Loading payments" className="space-y-3 px-5 pt-4 pb-6 sm:px-6"><Skeleton className="h-5" /><Skeleton className="h-5" /><Skeleton className="h-5 w-2/3" /></div>
      ) : !payments.length && !incomplete && <p className="px-5 pt-2 pb-5 text-mute sm:px-6">Nothing yet. Receipts will be kept here.</p>}
      {!loading && payments.length > 0 && (
        <ul className="mt-3 divide-y divide-hair border-t border-line">
          {payments.map(({ id, date, amount, status, description, url }) => (
            <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 px-5 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_6rem_6rem] sm:px-6">
              <span className="text-[0.9375rem] text-mute max-sm:row-start-2">{longDate(date)}</span>
              <span className="font-medium text-ink wrap-anywhere">{description}{status === 'unpaid' && <Badge after tone="stop">Not paid</Badge>}</span>
              <span className="type-figure text-right text-ink">{usd(amount / 100)}</span>
              <span className="text-right max-sm:row-start-2">{url && <a href={url} target="_blank" rel="noopener noreferrer" className={`${textLink} inline-flex min-h-9 items-center gap-1 text-[0.9375rem] pointer-coarse:min-h-11`}>{status === 'unpaid' ? 'Pay' : 'Receipt'}<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> for {description}, {longDate(date)} (opens in a new tab)</span></a>}</span>
            </li>
          ))}
        </ul>
      )}
      {!loading && incomplete && (
        <div className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 text-[0.9375rem] text-mute sm:px-6', payments.length > 0 && 'border-t border-line bg-paper')}>
          <p role="status">{payments.length ? 'Some payments didn’t load, so this list may be missing a few.' : 'We couldn’t load your payments.'}</p>
          <Button size="sm" variant="outline" onClick={() => void load()}>Try again</Button>
        </div>
      )}
    </Panel>
  )
}

/** Puts the two plans side by side and says exactly when the change happens and what it costs. */
function ChangePlanDialog({ open, onClose, to, saving, onConfirm, returnFocus, ...props }: {
  open: boolean
  onClose: () => void
  from: string
  to: PlanId
  interval: Interval
  renews: string
  canceled: boolean
  saving: boolean
  onConfirm: () => void
  returnFocus: () => HTMLElement | null
}) {
  const now = useMemo(() => ({ from: props.from, interval: props.interval, renews: props.renews, canceled: props.canceled }), [props.from, props.interval, props.renews, props.canceled])
  // The plan behind this changes just before it closes. What it says shouldn't.
  const { from, interval, renews, canceled } = useLast(open && !saving ? now : null) ?? now
  const upgrade = to === 'unlimited'
  const current = isCurrentPlan(from) ? from : null
  const rows = [
    { label: 'Live posts', before: current && postsText(current), after: postsText(to) },
    { label: 'Résumé credits a month', before: current && String(plans[current].credits), after: String(plans[to].credits) },
    { label: 'Support', before: current && plans[current].support, after: plans[to].support },
    { label: 'Price', before: current && rateText(current, interval), after: rateText(to, interval) },
  ]
  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={saving}
      returnFocus={returnFocus}
      title={`Switch to ${plans[to].name}`}
      footer={(
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={saving} onClick={onClose}>Stay on {planName(from)}</Button>
          <Button variant="accent" loading={saving} onClick={onConfirm}>Switch to {plans[to].name}</Button>
        </div>
      )}
    >
      <table className="w-full">
        <thead><tr className="text-left text-sm text-mute"><th className="pb-2 font-medium"><span className="sr-only">What you get</span></th><th className="pb-2 font-medium">Now</th><th aria-hidden="true" /><th className="pb-2 font-medium">After</th></tr></thead>
        <tbody>
          {rows.map(({ label, before, after }) => (
            <tr key={label} className="border-t border-hair">
              <th scope="row" className="py-3 pr-3 text-left text-[0.9375rem] font-normal text-mute">{label}</th>
              <td className="py-3 text-body">{before ?? '–'}</td>
              <td aria-hidden="true" className="px-2 text-brand-400"><ArrowRight size={16} /></td>
              <td className="py-3 font-semibold text-ink">{after}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Notice className="mt-4">
        {upgrade
          ? `This starts right away${canceled ? ', and keeps your plan going instead of ending it' : ''}. We’ll add the difference for the rest of this billing period to your next invoice.`
          : <>This starts {renews ? `on ${renews}` : 'when your current period ends'}. You keep everything in {planName(from)} until then.</>}
      </Notice>
    </Dialog>
  )
}

export function Billing({ userId, account, error, livePosts, checkout, onReload, onJobs, upgradeOpen }: {
  userId: string
  account: Account | null
  error: string | null
  livePosts: number
  checkout: ReturnType<typeof useCheckout>
  onReload: () => Promise<void>
  onJobs: () => void
  /** Arrived here from an offer to upgrade. */
  upgradeOpen?: boolean
}) {
  const confirm = useConfirm()
  const portal = useBillingPortal(userId)
  const schedule = useResource<{ scheduledChanges: Scheduled[] }>(`/api/subscription-schedule-status?userId=${userId}`)
  const [billing, setBilling] = useState<Interval>('yearly')
  const [pack, setPack] = useState<CreditPackId>('medium')
  const [target, setTarget] = useState<PlanId>('unlimited')
  const [changing, setChanging] = useState(!!upgradeOpen)
  const [busy, setBusy] = useState<string | null>(null)
  const planTitle = useRef<HTMLHeadingElement>(null)

  const subscription = account?.subscription ?? null
  const type = subscription ? account!.plan_type : null
  const interval = intervalOf(account)
  const ends = longDate(subscription?.current_period_end)
  const canceled = !!subscription?.cancelled_at
  const overdue = isOverdue(subscription)
  const pending = schedule.data?.scheduledChanges[0]
  const other: PlanId = type === 'unlimited' ? 'enterprise' : 'unlimited'

  /** Makes the change, then waits for the plan on screen to catch up, so the two never disagree. */
  async function manage(action: string, extra: object = {}) {
    setBusy(action)
    try {
      await request('/api/stripe/manage-subscription', { body: { action, userId, ...extra } })
      await Promise.all([onReload(), schedule.reload()])
    } finally {
      setBusy(null)
    }
  }

  async function changePlan() {
    const upgrade = target === 'unlimited'
    try {
      await manage(upgrade ? 'upgrade_immediate' : 'downgrade_end_cycle', { newPriceId: priceIds[target][interval ?? 'yearly'], newPlanType: target })
      setChanging(false)
      toast(upgrade ? 'You’re on Unlimited' : 'Change scheduled', { detail: upgrade ? 'Your new limits are ready to use.' : `You’ll move to ${plans[target].name}${ends ? ` on ${ends}` : ' when this period ends'}.` })
    } catch (cause) {
      const excess = cause instanceof RequestError ? Number(cause.data.excessJobs) || 0 : 0
      if (!excess) return void toast('Your plan didn’t change', { tone: 'error', detail: errorText(cause) })
      setChanging(false)
      if (await confirm({
        title: `Take down ${plural(excess, 'post')} first`,
        body: `${plans[target].name} keeps ${postsText(target)} posts live, and you have ${livePosts}. Take ${excess === 1 ? 'one' : excess} down, then switch.`,
        action: 'Go to your posts',
        cancel: 'Not now',
      })) onJobs()
    }
  }

  async function cancel() {
    if (busy || !await confirm({
      title: `Cancel ${planName(type)}?`,
      body: <><p>You’ll keep everything until {ends || 'the end of this billing period'}, and you won’t be charged again.</p><p>After that you’ll need a plan or a single post to publish. Your applicants and any credits you bought stay with your account.</p></>,
      action: 'Cancel my plan',
      cancel: 'Keep my plan',
      danger: true,
    })) return
    try {
      await manage('cancel')
      toast('Your plan is canceled', { tone: 'info', detail: ends ? `It’s yours until ${ends}.` : undefined })
      planTitle.current?.focus({ preventScroll: true })
    } catch (cause) {
      toast('Couldn’t cancel your plan', { tone: 'error', detail: errorText(cause) })
    }
  }

  async function keep(action: 'reactivate' | 'cancel_scheduled_change') {
    if (busy) return
    try {
      await manage(action)
      toast(`You’re staying on ${planName(type)}`)
      planTitle.current?.focus({ preventScroll: true })
    } catch (cause) {
      toast('That didn’t go through', { tone: 'error', detail: errorText(cause) })
    }
  }

  const extras = (
    <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
      <CreditPacks pack={pack} onPack={setPack} pending={checkout.pending === `credits-${pack}`} onBuy={() => void checkout.buy({ kind: 'credits', pack })} />
      <StandOut action={<Button variant="outline" onClick={onJobs}>Choose a post</Button>} />
    </div>
  )

  if (!account) {
    return (
      <>
        <SectionHeader title="Billing" />
        <Panel as="div" className="mt-6">
          {error ? <EmptyState industry="electric-td" title="We couldn’t load your plan" action={<Button onClick={() => void onReload()}>Try again</Button>}>{error}</EmptyState>
            : <div role="status" aria-label="Loading your plan" className="space-y-4 px-5 py-6 sm:px-6"><Skeleton className="h-8 w-40" /><Skeleton className="h-5 w-64" /><Skeleton className="h-16" /></div>}
        </Panel>
      </>
    )
  }

  if (!subscription || !type) {
    return (
      <>
        <SectionHeader title="Billing" action={<BillingToggle billing={billing} onBilling={setBilling} className="w-full sm:w-80" />}>
          {account.active_jobs_limit > 0 ? `You’ve paid for ${plural(account.active_jobs_limit, 'single post')}. A plan keeps more of them live.` : 'You’re not on a plan. Pay for one post, or keep a set of them live.'}
        </SectionHeader>
        <div className="mt-6">
          <h2 className="sr-only">Plans and prices</h2>
          <RateSheet billing={billing} action={(offer) => {
            const item: Purchase = offer === 'single' ? { kind: 'single' } : { kind: 'plan', plan: offer, billing }
            return <Button variant={offer === 'enterprise' ? 'accent' : 'outline'} loading={checkout.pending === purchaseKey(item)} onClick={() => void checkout.buy(item)}>{offer === 'single' ? 'Buy one post' : `Choose ${plans[offer].name}`}</Button>
          }} />
        </div>
        {extras}
        <Payments userId={userId} />
      </>
    )
  }

  const limit = account.active_jobs_limit
  return (
    <>
      <SectionHeader title="Billing" />
      <Panel aria-labelledby="plan-title" className="mt-6">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4 px-5 pt-5 pb-5 sm:px-6">
          <div>
            <h2 id="plan-title" ref={planTitle} tabIndex={-1} className="type-title flex flex-wrap items-center gap-3 text-2xl">{planName(type)}{overdue ? <Badge tone="stop" dot>Payment overdue</Badge> : canceled && <Badge tone="stop" dot>Canceled</Badge>}</h2>
            <p className="mt-1 text-mute">
              {isCurrentPlan(type) && interval && !canceled && `${rateText(type, interval)}. `}
              {ends && (canceled ? `Yours until ${ends}.` : !overdue && `Renews ${ends}.`)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            <Button variant={overdue ? 'accent' : 'outline'} loading={portal.opening} onClick={() => void portal.open()}><CreditCard size={17} aria-hidden="true" />{overdue ? 'Update your card' : 'Payment method'}</Button>
            {canceled ? <Button variant="accent" loading={busy === 'reactivate'} onClick={() => void keep('reactivate')}>Keep my plan</Button>
              : isCurrentPlan(type) && !pending && !overdue && <Button onClick={() => { if (!busy) { setTarget(other); setChanging(true) } }}>Switch to {plans[other].name}</Button>}
          </div>
        </div>
        {overdue && (
          <div className="px-5 pb-5 sm:px-6">
            <Notice tone="stop">Your last payment didn’t go through. Your posts are still live, but your plan can’t publish new ones until it’s paid.</Notice>
          </div>
        )}
        {pending && (
          <div className="px-5 pb-5 sm:px-6">
            <Notice className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <span>You’ll move to <strong className="font-semibold">{planName(pending.newPlan)}</strong> on {longDate(pending.effectiveDate)}.</span>
              <Button variant="outline" size="sm" loading={busy === 'cancel_scheduled_change'} onClick={() => void keep('cancel_scheduled_change')}>Stay on {planName(type)}</Button>
            </Notice>
          </div>
        )}
        <dl className="grid divide-y divide-line border-t border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-4 sm:px-6">
            <dt className="text-sm text-mute">Live posts</dt>
            <dd className="mt-1"><span className="type-figure text-2xl text-ink">{livePosts}</span>{!overdue && <span className="text-mute"> {isUnlimited(limit) ? 'of as many as you like' : `of ${limit}`}</span>}</dd>
            {!overdue && !isUnlimited(limit) && <dd className="mt-2.5"><Meter label="Live posts in use" value={livePosts} max={limit} tone={livePosts >= limit ? 'accent' : 'brand'} /></dd>}
          </div>
          <div className="px-5 py-4 sm:px-6">
            <dt className="text-sm text-mute">Résumé credits left</dt>
            <dd className="mt-1"><span className="type-figure text-2xl text-ink">{account.credits.toLocaleString('en-US')}</span></dd>
          </div>
          <div className="px-5 py-4 sm:px-6">
            <dt className="text-sm text-mute">{isCurrentPlan(type) ? `${plans[type].support} support` : 'Support'}</dt>
            <dd className="-mt-1 -mb-2.5"><a href={`mailto:${EMPLOYER_EMAIL}`} className={`${textLink} inline-flex min-h-11 items-center wrap-anywhere`}>{EMPLOYER_EMAIL}</a></dd>
          </div>
        </dl>
      </Panel>

      {extras}

      <Payments userId={userId} />

      {!canceled && (
        <p className="mt-6 text-[0.9375rem] text-mute">
          Not hiring for a while? <button type="button" aria-busy={busy === 'cancel' || undefined} onClick={() => void cancel()} className={`${textLink} min-h-11 aria-busy:cursor-progress aria-busy:no-underline`}>{busy === 'cancel' ? 'Canceling your plan…' : 'Cancel your plan'}</button>
        </p>
      )}

      {isCurrentPlan(type) && <ChangePlanDialog open={changing} onClose={() => setChanging(false)} from={type} to={target} interval={interval ?? 'yearly'} renews={ends} canceled={canceled} saving={!!busy} onConfirm={() => void changePlan()} returnFocus={() => (pending ? planTitle.current : null)} />}
    </>
  )
}
