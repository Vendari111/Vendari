'use client'

import { FormEvent, Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, CheckCircle2, MailCheck } from 'lucide-react'
import { verifyEmail } from '@/app/actions/auth'
import { AuthLayout } from '@/components/auth/AuthLayout'

function VerifyEmailContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialEmail = useMemo(() => searchParams.get('email') || '', [searchParams])
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [verified, setVerified] = useState(false)

  useEffect(() => {
    setEmail(initialEmail)
  }, [initialEmail])

  useEffect(() => {
    if (!verified) return
    const timeout = window.setTimeout(() => router.push('/login'), 3000)
    return () => window.clearTimeout(timeout)
  }, [router, verified])

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter the email you registered with.')
      return
    }
    if (!code.trim() || code.trim().length !== 6) {
      setError('Enter the 6-digit code from your email.')
      return
    }

    setLoading(true)
    try {
      const result = await verifyEmail(trimmedEmail, code.trim())
      if (result.success) {
        setVerified(true)
        return
      }
      setError(result.error || 'Verification failed. Please try again.')
    } catch {
      setError('We could not reach Vendari. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout mode="signup">
      {verified ? (
        <>
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-positive/10 text-positive"><CheckCircle2 className="h-6 w-6" /></div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-positive">You’re all set</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Your workspace is ready.</h1>
          <p className="mt-3 text-sm leading-6 text-text-secondary">Your email is confirmed. Sign in to start bringing your business into focus.</p>
          <Link href="/login" className="dashboard-primary mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white">Continue to sign in <ArrowRight className="h-4 w-4" /></Link>
          <p className="mt-4 text-center text-xs text-text-muted">You’ll be taken to sign in automatically in a few seconds.</p>
        </>
      ) : (
        <>
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue/10 text-blue"><MailCheck className="h-5 w-5" /></div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue">One last step</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Confirm it’s really you.</h1>
          <p className="mt-3 text-sm leading-6 text-text-secondary">Enter the 6-digit code we sent to your email to securely open your new Vendari workspace.</p>
          <form onSubmit={handleVerify} className="mt-8 space-y-5" noValidate>
            <div>
              <label htmlFor="verify-email" className="text-sm font-semibold text-ink">Email address</label>
              <input id="verify-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="dashboard-input mt-1.5 min-h-12 w-full px-3.5" disabled={loading} />
            </div>
            <div>
              <label htmlFor="verify-code" className="text-sm font-semibold text-ink">Verification code</label>
              <input id="verify-code" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className="dashboard-input mt-1.5 min-h-14 w-full px-3.5 text-center font-mono text-xl tracking-[0.45em]" placeholder="000000" disabled={loading} />
              <p className="mt-1.5 text-xs text-text-muted">Check your inbox, including your spam folder.</p>
            </div>
            {error && <p role="alert" className="rounded-xl border border-negative/20 bg-negative/5 px-3.5 py-3 text-sm text-negative">{error}</p>}
            <button type="submit" disabled={loading} className="dashboard-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-65">{loading ? 'Checking your code…' : 'Verify and continue'} {!loading && <ArrowRight className="h-4 w-4" />}</button>
          </form>
          <p className="mt-6 text-center text-sm text-text-secondary">Already verified? <Link href="/login" className="font-semibold text-blue hover:underline">Sign in</Link></p>
        </>
      )}
    </AuthLayout>
  )
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-bg"><div className="h-8 w-8 animate-spin rounded-full border-2 border-blue/20 border-t-blue" /></main>}><VerifyEmailContent /></Suspense>
}
