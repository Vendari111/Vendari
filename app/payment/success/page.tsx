'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Clock3 } from 'lucide-react'
import { verifyStorefrontPayment } from '@/app/actions/payment'

export default function PaymentSuccessPage() {
  const [storefrontResult, setStorefrontResult] = useState<'idle' | 'verifying' | 'verified' | 'failed'>('idle')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('type') !== 'storefront') return
    const reference = params.get('reference')
    if (!reference) {
      setStorefrontResult('failed')
      return
    }
    setStorefrontResult('verifying')
    verifyStorefrontPayment(reference).then((result) => {
      setStorefrontResult(result.success ? 'verified' : 'failed')
    }).catch(() => setStorefrontResult('failed'))
  }, [])

  const verified = storefrontResult === 'verified'
  const failed = storefrontResult === 'failed'

  return (
    <main className="auth-shell">
      <section className="auth-card p-8 text-center">
        <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${verified ? 'bg-positive/10 text-positive' : failed ? 'bg-negative/10 text-negative' : 'bg-blue/10 text-blue'}`}>{verified ? <CheckCircle2 className="h-7 w-7" /> : <Clock3 className="h-7 w-7" />}</div>
        <h1 className="mt-6 font-display text-3xl font-semibold text-ink">{verified ? 'Payment confirmed' : failed ? 'Confirmation needed' : storefrontResult === 'verifying' ? 'Confirming your payment' : "You're back in Vendari"}</h1>
        <p className="mt-3 text-sm leading-6 text-text-secondary">
          {verified
            ? 'Your order has been recorded successfully.'
            : failed
              ? 'Vendari could not confirm the storefront order. Check your payment provider for the transaction status, then contact support if you need help.'
              : storefrontResult === 'verifying'
                ? 'We are checking your order with the payment provider. This should only take a moment.'
                : 'Review your membership and billing status in Settings. If you just completed a payment, allow a moment for the status to update.'}
        </p>
        {!verified && <div className={`mt-6 flex items-start gap-3 rounded-xl border p-4 text-left ${failed ? 'border-negative/20 bg-negative/5' : 'border-blue/20 bg-blue/5'}`}><Clock3 className={`mt-0.5 h-5 w-5 shrink-0 ${failed ? 'text-negative' : 'text-blue'}`} /><p className="text-sm leading-6 text-text-secondary">{failed ? 'Avoid retrying a payment until you have checked its status.' : 'Your Membership page shows the current plan and billing status.'}</p></div>}
        <Link href="/dashboard/settings/billing" className="dashboard-primary mt-7 inline-flex w-full items-center justify-center rounded-lg px-4 py-3 text-sm font-semibold">View Membership</Link>
      </section>
    </main>
  )
}
