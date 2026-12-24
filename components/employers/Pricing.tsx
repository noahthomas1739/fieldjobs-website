'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BillingToggle, CreditPacks, RateSheet, StandOut, type Offer } from '@/components/employers/RateSheet'
import { Notice } from '@/components/ui/Display'
import { Button, ButtonLink } from '@/components/ui/Button'
import { useConfirm } from '@/components/ui/Confirm'
import { toast } from '@/components/ui/Toast'
import { useArrival } from '@/hooks/useArrival'
import { useCheckout } from '@/hooks/useCheckout'
import { useFreePost } from '@/hooks/useFreePost'
import { useResource } from '@/hooks/useResource'
import { purchaseFromKey, purchaseKey, type Purchase } from '@/lib/checkout'
import type { Account } from '@/lib/employer'
import { creditPacks, FREE_POST_DAYS, plans, singlePost, usd, type Billing, type CreditPackId } from '@/lib/plans'

function describe(purchase: Purchase) {
  if (purchase.kind === 'plan') {
    const plan = plans[purchase.plan]
    return `${plan.name}, ${purchase.billing === 'yearly' ? `${usd(plan.yearlyTotal)} a year` : `${usd(plan.monthly)} a month`}`
  }
  if (purchase.kind === 'credits') {
    const pack = creditPacks.find(({ id }) => id === purchase.pack)
    return pack ? `${pack.credits} résumé credits, ${usd(pack.price)}` : ''
  }
  return `One job post, ${usd(singlePost.price)}`
}

export function Pricing() {
  const router = useRouter()
  const confirm = useConfirm()
  const freePost = useFreePost()
  const { user, isEmployer, isSeeker } = freePost
  const { pending, buy } = useCheckout(user?.id)
  const { data: account } = useResource<Account>(user && isEmployer ? `/api/subscription-status?userId=${user.id}` : null)
  const currentPlan = account?.subscription ? account.plan_type : null
  const [billing, setBilling] = useState<Billing>('yearly')
  const [pack, setPack] = useState<CreditPackId>('medium')
  const [resumed, setResumed] = useState<Purchase | null>(null)
  const plansTitle = useRef<HTMLHeadingElement>(null)

  // Picks up where someone left off: back from Stripe, or back from creating an account.
  useArrival(['credits_canceled', 'buy'], (params) => {
    if ('credits_canceled' in params) toast('Checkout closed', { tone: 'info', detail: 'Nothing was charged.' })
    const item = purchaseFromKey(params.buy ?? null)
    if (!item) return
    if (item.kind === 'plan') setBilling(item.billing)
    if (item.kind === 'credits') setPack(item.pack)
    setResumed(item)
    plansTitle.current?.scrollIntoView({ block: 'start' })
  })

  async function purchase(item: Purchase) {
    if (isEmployer) return buy(item)
    if (isSeeker && !await confirm({
      title: 'Buying needs an employer account',
      body: 'You’re signed in as a job seeker. You can set up a separate employer account with a different email.',
      action: 'Set one up',
    })) return
    router.push(`/auth/signup?type=employer&returnTo=${encodeURIComponent(`/employers?buy=${purchaseKey(item)}`)}`)
  }

  function action(offer: Offer) {
    if (offer === 'single') return <Button variant="outline" loading={pending === 'single'} onClick={() => void purchase({ kind: 'single' })}>Buy one post</Button>
    if (currentPlan) return <ButtonLink href="/employer?tab=billing" variant="outline">{currentPlan === offer ? 'Manage your plan' : `Switch to ${plans[offer].name}`}</ButtonLink>
    const item: Purchase = { kind: 'plan', plan: offer, billing }
    return <Button variant={offer === 'enterprise' ? 'accent' : 'outline'} loading={pending === purchaseKey(item)} onClick={() => void purchase(item)}>Choose {plans[offer].name}</Button>
  }

  return (
    <section id="plans" aria-labelledby="plans-title" className="mx-auto max-w-[88rem] scroll-mt-6 px-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h2 id="plans-title" ref={plansTitle} className="type-title scroll-mt-6 text-[clamp(1.75rem,3.2vw,2.5rem)]">Pricing</h2>
          <p className="mt-2 text-lg text-mute">Pay for one post, or keep a set of them live all year.</p>
        </div>
        <BillingToggle billing={billing} onBilling={setBilling} className="w-full sm:w-80" />
      </div>

      {resumed && isEmployer && !(resumed.kind === 'plan' && currentPlan) && (
        <Notice tone="accent" className="mt-6 flex animate-rise flex-wrap items-center justify-between gap-3">
          <span>You’re all set up. Ready to check out with <strong className="font-semibold">{describe(resumed)}</strong>?</span>
          <Button variant="accent" loading={pending === purchaseKey(resumed)} onClick={() => void buy(resumed)}>Continue to checkout</Button>
        </Notice>
      )}

      <div className="mt-7">
        <RateSheet
          billing={billing}
          currentPlan={currentPlan}
          highlighted={resumed?.kind === 'plan' ? resumed.plan : resumed?.kind === 'single' ? 'single' : null}
          action={action}
          header={(freePost.eligible || isSeeker) && !freePost.loading && (
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-line bg-brand-50 px-5 py-4 sm:px-6">
              <p className="text-ink"><strong className="font-semibold">Your first post is free.</strong> It runs for {FREE_POST_DAYS} days, and you don’t need a credit card.</p>
              <ButtonLink href={freePost.href} variant="primary">Post a free job</ButtonLink>
            </div>
          )}
        />
      </div>

      <h3 className="type-title mt-14 text-2xl">Extras</h3>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <StandOut heading="h4" action={<ButtonLink href={isEmployer ? '/employer?tab=jobs' : `/auth/signup?type=employer&returnTo=${encodeURIComponent('/employer?tab=jobs')}`} variant="outline">Choose a post</ButtonLink>} />
        <CreditPacks heading="h4" pack={pack} onPack={setPack} pending={pending === `credits-${pack}`} onBuy={() => void purchase({ kind: 'credits', pack })} highlighted={resumed?.kind === 'credits'} />
      </div>
    </section>
  )
}
