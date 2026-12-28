'use client'

import { FormEvent, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Eye, EyeOff, BriefcaseBusiness, Check, MailCheck, UserRound } from 'lucide-react'
import { register } from '@/app/actions/auth'
import { AuthLayout } from '@/components/auth/AuthLayout'

export default function RegisterPage() {
  const router = useRouter()
  const [step, setStep] = useState<1 | 2>(1)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [referralCode, setReferralCode] = useState('')
  const [referrerFirstName, setReferrerFirstName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    router.prefetch('/verify-email')
  }, [router])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    let code = params.get('ref')?.trim().toUpperCase() || ''

    if (!code) {
      const cookieValue = document.cookie.split('; ').find((row) => row.startsWith('vendari_ref='))?.split('=')[1]
      if (cookieValue) code = decodeURIComponent(cookieValue)
    }

    if (!code) return
    const normalizedCode = code.toUpperCase()
    setReferralCode(normalizedCode)
    document.cookie = `vendari_ref=${encodeURIComponent(normalizedCode)}; path=/; max-age=${60 * 60 * 24 * 30}; sameSite=Lax`

    const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '')
    if (!apiBase) return
    fetch(`${apiBase}/referrals/validate/${encodeURIComponent(normalizedCode)}/`, { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => setReferrerFirstName(payload?.valid ? payload.referrer_first_name || '' : ''))
      .catch(() => setReferrerFirstName(''))
  }, [])

  function continueToBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!fullName.trim()) return setError('Enter your name so Vendari can greet you properly.')
    if (!email.trim() || !email.includes('@')) return setError('Enter a valid email address.')
    if (password.length < 8) return setError('Use at least 8 characters for your password.')
    setStep(2)
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!businessName.trim()) return setError('What should we call your business workspace?')
    setLoading(true)
    try {
      const result = await register(email.trim(), password, businessName.trim(), fullName.trim(), referralCode)
      if (result.success) {
        router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`)
        return
      }
      setError(result.error || 'Check the details and try registering again.')
    } catch {
      setError('We could not reach Vendari. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout mode="signup">
      <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue/10 text-blue">
        {step === 1 ? <UserRound className="h-5 w-5" /> : <BriefcaseBusiness className="h-5 w-5" />}
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue">A better start for your business</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        {step === 1 ? 'Let’s start with you.' : 'Make this space yours.'}
      </h1>
      <p className="mt-3 text-sm leading-6 text-text-secondary">
        {step === 1 ? 'Create your secure account. Your business workspace is the next step.' : 'Give your workspace a name. You can add the rest of your business details whenever you’re ready.'}
      </p>

      <div className="mt-7" aria-label={`Step ${step} of 2`}>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink"><span className={`flex h-7 w-7 items-center justify-center rounded-full ${step === 1 ? 'bg-ink text-white' : 'bg-positive/10 text-positive'}`}>{step === 1 ? '1' : <Check className="h-4 w-4" />}</span><span>Your account</span></div>
          <span className="h-px flex-1 bg-border" />
          <div className={`flex items-center gap-2 text-xs font-semibold ${step === 2 ? 'text-ink' : 'text-text-muted'}`}><span className={`flex h-7 w-7 items-center justify-center rounded-full ${step === 2 ? 'bg-ink text-white' : 'border border-border bg-surface'}`}>2</span><span>Your business</span></div>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-border"><div className={`h-full rounded-full bg-blue transition-[width] duration-300 ${step === 1 ? 'w-1/2' : 'w-full'}`} /></div>
      </div>

      {referrerFirstName && <div className="mt-5 rounded-xl border border-blue/15 bg-blue/5 px-3.5 py-3 text-sm text-text-secondary">You were invited by <span className="font-semibold text-ink">{referrerFirstName}</span>. Your referral will be included when you create your account.</div>}

      {step === 1 ? (
        <form onSubmit={continueToBusiness} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="register-name" className="text-sm font-semibold text-ink">Your name</label>
            <input id="register-name" value={fullName} onChange={(event) => setFullName(event.target.value)} className="dashboard-input mt-1.5 min-h-12 w-full px-3.5" autoComplete="name" disabled={loading} />
          </div>
          <div>
            <label htmlFor="register-email" className="text-sm font-semibold text-ink">Work email</label>
            <input id="register-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="dashboard-input mt-1.5 min-h-12 w-full px-3.5" disabled={loading} />
          </div>
          <div>
            <label htmlFor="register-password" className="text-sm font-semibold text-ink">Create password</label>
            <div className="relative mt-1.5">
              <input id="register-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="dashboard-input min-h-12 w-full px-3.5 pr-12" disabled={loading} />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue" aria-label={showPassword ? 'Hide password' : 'Show password'} disabled={loading}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-xs text-text-muted">Use at least 8 characters.</p>
          </div>
          {error && <p role="alert" className="rounded-xl border border-negative/20 bg-negative/5 px-3.5 py-3 text-sm text-negative">{error}</p>}
          <button type="submit" className="dashboard-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white">Continue <ArrowRight className="h-4 w-4" /></button>
        </form>
      ) : (
        <form onSubmit={createWorkspace} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="register-business" className="text-sm font-semibold text-ink">Business or workspace name</label>
            <input id="register-business" value={businessName} onChange={(event) => setBusinessName(event.target.value)} className="dashboard-input mt-1.5 min-h-12 w-full px-3.5" autoComplete="organization" />
            <p className="mt-1.5 text-xs text-text-muted">This name appears across your Vendari workspace.</p>
          </div>
          <div className="rounded-xl border border-border bg-white p-4">
            <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue/10 text-blue"><MailCheck className="h-4 w-4" /></span><div className="min-w-0"><p className="text-sm font-semibold text-ink">One quick email check</p><p className="mt-0.5 text-xs leading-5 text-text-secondary">We’ll send a verification code to {email.trim() || 'your email'} before opening your workspace.</p></div></div>
          </div>
          {error && <p role="alert" className="rounded-xl border border-negative/20 bg-negative/5 px-3.5 py-3 text-sm text-negative">{error}</p>}
          <button type="submit" disabled={loading} className="dashboard-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-65">
            {loading ? 'Creating your workspace…' : 'Create my workspace'} {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => { setStep(1); setError('') }} disabled={loading} className="flex min-h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-text-secondary hover:text-ink"><ArrowLeft className="h-4 w-4" />Back to account details</button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-text-secondary">Already have a Vendari account? <Link href="/login" className="font-semibold text-blue hover:underline">Sign in</Link></p>
      <p className="mt-4 text-center text-xs leading-5 text-text-muted">By creating an account, you agree to our <Link href="/terms" className="underline decoration-border underline-offset-2 hover:text-ink">Terms</Link> and <Link href="/privacy" className="underline decoration-border underline-offset-2 hover:text-ink">Privacy Policy</Link>.</p>
    </AuthLayout>
  )
}
