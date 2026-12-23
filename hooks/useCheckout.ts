'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from '@/components/ui/Toast'
import { checkout, purchaseKey, type Purchase } from '@/lib/checkout'
import { errorText, RequestError } from '@/lib/http'
import { useRestored } from './useRestored'

/** Starts a purchase and tracks which button is busy until Stripe's page takes over. */
export function useCheckout(userId: string | undefined) {
  const [pending, setPending] = useState<string | null>(null)
  const router = useRouter()

  useRestored(() => setPending(null))

  const buy = useCallback(async (purchase: Purchase) => {
    if (!userId || pending) return
    setPending(purchaseKey(purchase))
    try {
      await checkout(purchase, userId)
    } catch (error) {
      setPending(null)
      if (error instanceof RequestError && error.data.redirectToBilling) {
        toast('You already have a plan', { tone: 'info', detail: 'You can change it from Billing.' })
        router.push('/employer?tab=billing')
      } else toast('Checkout didn’t open', { tone: 'error', detail: errorText(error) })
    }
  }, [userId, pending, router])

  return { pending, buy }
}
