'use client'

import { FormEvent, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { login, restoreRememberedSession } from '@/app/actions/auth'
import { AuthLayout } from '@/components/auth/AuthLayout'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [restoring, setRestoring] = useState(true)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetStep, setResetStep] = useState<'request' | 'confirm'>('request')
  const [resetCode, setResetCode] = useState('')
  const [resetPassword, setResetPassword] = useState('')
  const [showResetPassword, setShowResetPassword] = useState(false)
  const [resetMessage, setResetMessage] = useState('')

  useEffect(() => {
    router.prefetch('/dashboard')
  }, [router])

  useEffect(() => {
    let active = true
    restoreRememberedSession().then((result) => {
      if (active && result.success) window.location.replace('/dashboard')
    }).finally(() => {
      if (active) setRestoring(false)
    })
    return () => { active = false }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const trimmedEmail = email.trim()
    if (!trimmedEmail) return setError('Enter the email address on your Vendari account.')
    if (!password) return setError('Enter your password to continue.')

    setLoading(true)
    try {
      const result = await login(trimmedEmail, password, rememberMe)
      if (result.success) {
        window.location.assign('/dashboard')
        return
      }
      if (result.error?.includes('verify your email')) {
        router.push(`/verify-email?email=${encodeURIComponent(trimmedEmail)}`)
        return
      }
      setError(result.error || 'Check your email and password, then try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResetRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setResetMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/auth/password-reset/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(result.detail || 'We could not start the password reset.')
        return
      }
      setResetStep('confirm')
      setResetMessage('If an account matches that email, a reset code has been sent. Check your inbox.')
    } catch {
      setError('We could not reach Vendari. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResetConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setResetMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/auth/password-reset/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: resetCode.trim(), password: resetPassword }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(result.detail || 'The reset code is invalid or expired.')
        return
      }
      setResetOpen(false)
      setResetStep('request')
      setResetCode('')
      setResetPassword('')
      setShowResetPassword(false)
      setResetMessage('Password reset successfully. Sign in with your new password.')
    } catch {
      setError('We could not reach Vendari. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout mode="login">
      <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue/10 text-blue">
        <LockKeyhole className="h-5 w-5" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue">{resetOpen ? 'Account recovery' : 'Welcome back'}</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
        {resetOpen ? 'Let’s get you back in.' : 'Your business, right where you left it.'}
      </h1>
      <p className="mt-3 text-sm leading-6 text-text-secondary">
        {resetOpen ? 'We’ll help you securely reset your password.' : 'Sign in to pick up where you left off.'}
      </p>

      {resetOpen ? (
        <form onSubmit={resetStep === 'request' ? handleResetRequest : handleResetConfirm} className="mt-8 space-y-5" noValidate>
          <div>
            <label htmlFor="reset-email" className="text-sm font-semibold text-ink">Email address</label>
            <input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="dashboard-input mt-2 min-h-12 w-full px-3.5" disabled={loading} required />
          </div>
          {resetStep === 'confirm' && <>
            <div>
              <label htmlFor="reset-code" className="text-sm font-semibold text-ink">Reset code</label>
              <input id="reset-code" inputMode="numeric" autoComplete="one-time-code" value={resetCode} onChange={(event) => setResetCode(event.target.value)} className="dashboard-input mt-2 min-h-12 w-full px-3.5" disabled={loading} required />
            </div>
            <div>
              <label htmlFor="reset-password" className="text-sm font-semibold text-ink">New password</label>
              <div className="relative mt-2">
                <input id="reset-password" type={showResetPassword ? 'text' : 'password'} autoComplete="new-password" value={resetPassword} onChange={(event) => setResetPassword(event.target.value)} className="dashboard-input min-h-12 w-full px-3.5 pr-12" disabled={loading} minLength={8} required />
                <button type="button" onClick={() => setShowResetPassword((visible) => !visible)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue" aria-label={showResetPassword ? 'Hide password' : 'Show password'} disabled={loading}>
                  {showResetPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </>}
          {error && <p role="alert" className="rounded-xl border border-negative/20 bg-negative/5 px-3.5 py-3 text-sm text-negative">{error}</p>}
          {resetMessage && <p role="status" className="rounded-xl border border-positive/20 bg-positive/5 px-3.5 py-3 text-sm text-positive">{resetMessage}</p>}
          <button type="submit" disabled={loading} className="dashboard-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-65">
            {loading ? 'Please wait…' : resetStep === 'request' ? 'Send reset code' : 'Change password'} {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
          <button type="button" onClick={() => { setResetOpen(false); setResetStep('request'); setError(''); setResetMessage('') }} className="flex min-h-11 w-full items-center justify-center gap-2 text-sm font-semibold text-text-secondary hover:text-ink"><ArrowLeft className="h-4 w-4" />Back to sign in</button>
        </form>
      ) : (
        <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
          <div>
            <label htmlFor="login-email" className="text-sm font-semibold text-ink">Email address</label>
            <input id="login-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="dashboard-input mt-2 min-h-12 w-full px-3.5" disabled={loading || restoring} />
          </div>
          <div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="login-password" className="text-sm font-semibold text-ink">Password</label>
              <button type="button" onClick={() => { setResetOpen(true); setError(''); setResetMessage('') }} className="min-h-11 text-sm font-semibold text-blue hover:underline">Forgot password?</button>
            </div>
            <div className="relative mt-1">
              <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="dashboard-input min-h-12 w-full px-3.5 pr-12" disabled={loading || restoring} />
              <button type="button" onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue" aria-label={showPassword ? 'Hide password' : 'Show password'} disabled={loading || restoring}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <label htmlFor="remember-me" className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-text-secondary">
            <input id="remember-me" type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 rounded border-border text-blue focus:ring-blue" disabled={loading || restoring} />
            Keep me signed in on this device
          </label>
          {error && <p role="alert" className="rounded-xl border border-negative/20 bg-negative/5 px-3.5 py-3 text-sm text-negative">{error}</p>}
          <button type="submit" disabled={loading || restoring} className="dashboard-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-65">
            {loading || restoring ? 'Preparing your workspace…' : 'Sign in'} {!loading && !restoring && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
      )}

      {!resetOpen && <p className="mt-7 text-center text-sm text-text-secondary">New to Vendari? <Link href="/register" className="font-semibold text-blue hover:underline">Create your workspace</Link></p>}
      {resetMessage && !resetOpen && <p role="status" className="mt-4 rounded-xl border border-positive/20 bg-positive/5 px-3.5 py-3 text-center text-sm text-positive">{resetMessage}</p>}
    </AuthLayout>
  )
}
