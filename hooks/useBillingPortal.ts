'use client'

import { useCallback, useState } from 'react'
import { toast } from '@/components/ui/Toast'
import { errorText, request } from '@/lib/http'
import { useRestored } from './useRestored'

/** Opens Stripe's own page for cards and invoices. `opening` holds until the browser leaves. */
export function useBillingPortal(userId: string) {
  const [opening, setOpening] = useState(false)
  useRestored(() => setOpening(false))

  const open = useCallback(async () => {
    setOpening(true)
    try {
      const { url } = await request<{ url: string }>('/api/stripe/manage-subscription', { body: { action: 'get_billing_portal', userId } })
      window.location.assign(url)
    } catch (cause) {
      setOpening(false)
      toast('Couldn’t open your payment details', { tone: 'error', detail: errorText(cause) })
    }
  }, [userId])

  return { opening, open }
}
