'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, BarChart3, Bot, CalendarDays, Check, Crown, CreditCard, ShieldCheck, Sparkles, Users, Workflow } from 'lucide-react'

import { getBusiness } from '@/app/actions/business'
import { getPlans, getSubscription, initializePayment } from '@/app/actions/payment'
import { LoadingButton } from '@/components/ui/loading-button'

type Plan = {
  id: number
  name: string
  amount: number
  interval: 'monthly' | 'yearly'
  feature_flags: Record<string, boolean>
  limits: Record<string, number>
}

type Subscription = {
  plan: string
  plan_id: number | null
  billing_interval: 'monthly' | 'yearly'
  status: string
  renews_at: string | null
  trial_active: boolean
  trial_ends_at: string | null
  feature_flags: Record<string, boolean>
}

const PRO_FEATURES: Array<{
  flag: string
  title: string
  description: string
  icon: typeof Sparkles
}> = [
  { flag: 'ai_insights', title: 'Business AI insights', description: 'Understand the numbers behind your business.', icon: Sparkles },
  { flag: 'nl_reporting', title: 'Ask your reports', description: 'Explore business performance in natural language.', icon: Bot },
  { flag: 'forecasting', title: 'Sales forecasting', description: 'Use your available history to plan ahead.', icon: BarChart3 },
  { flag: 'voice_entry', title: 'Voice entry', description: 'Record supported business activity by voice.', icon: Workflow },
  { flag: 'invoice_ai', title: 'AI invoice drafting', description: 'Turn a description into an invoice draft.', icon: Sparkles },
  { flag: 'advanced_reports', title: 'Advanced reports', description: 'Get a deeper view of business performance.', icon: BarChart3 },
  { flag: 'payments', title: 'Online payments', description: 'Accept supported Paystack payments.', icon: CreditCard },
  { flag: 'team_members', title: 'Team access', description: 'Invite staff and accountants to your workspace.', icon: Users },
]

const currency = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 2,
})

const LIMIT_LABELS: Record<string, (value: number) => string> = {
  invoices_per_month: (value) => `${value} invoices per month`,
  ai_questions: (value) => `${value} AI questions per month`,
  voice_entries: (value) => `${value} voice entries per month`,
}

function formatDate(value: string | null) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(date)
}

export default function BillingPage() {
  const [businessId, setBusinessId] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [plans, setPlans] = useState<Plan[]>([])
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingPayment, setLoadingPayment] = useState(false)
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'yearly'>('monthly')
  const [error, setError] = useState('')
  const paymentRef = useRef(false)

  useEffect(() => {
    async function loadMembership() {
      setLoading(true)
      setError('')
      try {
        const [business, planResult] = await Promise.all([getBusiness(), getPlans()])
        if (!business) {
          setError('We could not find a business workspace for this account.')
          return
        }
        setBusinessId(String(business.id))
        setBusinessName(business.name)
        if (!planResult.success) {
          setError(planResult.error || 'Unable to load membership plans.')
          return
        }
        setPlans(planResult.data.filter((plan) => plan.name.toLowerCase() === 'pro' && plan.amount > 0))
        const subscriptionResult = await getSubscription(String(business.id))
        if (!subscriptionResult.success) {
          setError(subscriptionResult.error || 'Unable to load your membership status.')
          return
        }
        if (!subscriptionResult.data) {
          setError('Your membership status is unavailable right now.')
          return
        }
        setSubscription(subscriptionResult.data)
        setBillingInterval(subscriptionResult.data.billing_interval || 'monthly')
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load membership details.')
      } finally {
        setLoading(false)
      }
    }

    void loadMembership()
  }, [])

  const selectedPlan = plans.find((plan) => plan.interval === billingInterval)
  const monthlyPlan = plans.find((plan) => plan.interval === 'monthly')
  const yearlyPlan = plans.find((plan) => plan.interval === 'yearly')
  const annualSavings = monthlyPlan && yearlyPlan
    ? monthlyPlan.amount * 12 - yearlyPlan.amount
    : 0
  const activeSubscription = subscription?.status === 'active'
    && (!subscription.renews_at || new Date(subscription.renews_at).getTime() > Date.now())
  const membershipIsActive = Boolean(subscription?.trial_active || activeSubscription)
  const planLimits = selectedPlan
    ? Object.entries(selectedPlan.limits)
      .flatMap(([key, value]) => LIMIT_LABELS[key] && Number.isFinite(value) && value > 0
        ? [LIMIT_LABELS[key](value)]
        : [])
    : []
  const availableFeatures = useMemo(
    () => PRO_FEATURES.filter((feature) => selectedPlan?.feature_flags?.[feature.flag]),
    [selectedPlan],
  )

  const startPayment = async () => {
    if (paymentRef.current) return
    paymentRef.current = true
    setLoadingPayment(true)
    setError('')
    try {
      if (!selectedPlan) {
        setError('This billing option is not available yet.')
        return
      }
      const result = await initializePayment(businessId, String(selectedPlan.id), billingInterval)
      if ('authorization_url' in result && result.success && result.authorization_url) {
        window.location.assign(result.authorization_url)
        return
      }
      setError(result.error || 'Unable to start secure payment.')
    } catch (paymentError) {
      setError(paymentError instanceof Error ? paymentError.message : 'Unable to start secure payment.')
    } finally {
      paymentRef.current = false
      setLoadingPayment(false)
    }
  }

  return (
    <div className="dashboard-page md:pl-8">
      <main className="mx-auto max-w-6xl space-y-6">
        <section className="relative isolate overflow-hidden rounded-[28px] bg-ink px-5 py-7 text-white shadow-[var(--shadow-card)] sm:px-8 sm:py-9">
          <div aria-hidden="true" className="absolute -right-20 -top-28 -z-10 h-72 w-72 rounded-full bg-blue/20 blur-3xl" />
          <div className="relative flex flex-col justify-between gap-7 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-blue-200">
                <Crown className="h-3.5 w-3.5" /> Vendari membership
              </p>
              <h1 className="mt-5 font-display text-3xl font-semibold tracking-tight sm:text-4xl">More clarity. More control.</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                Pro brings your reporting, AI tools, online payments, and team workflow together around the business you are building.
              </p>
              {businessName && <p className="mt-5 text-sm text-slate-400">Workspace <span className="font-medium text-white">{businessName}</span></p>}
            </div>

            <div className="w-full rounded-2xl border border-white/10 bg-white/[0.06] p-4 sm:max-w-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">Your access</p>
                  <p className="mt-2 text-lg font-semibold capitalize text-white">
                    {loading ? 'Loading…' : activeSubscription ? 'Pro active' : subscription?.trial_active ? 'Pro trial' : 'Pro inactive'}
                  </p>
                </div>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${membershipIsActive ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/10 text-slate-300'}`}>
                  {membershipIsActive ? <ShieldCheck className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                </span>
              </div>
              <p className="mt-3 text-sm leading-5 text-slate-300">
                {activeSubscription && subscription?.renews_at
                  ? `Membership renews ${formatDate(subscription.renews_at) ?? 'as scheduled'}.`
                  : subscription?.trial_active && subscription.trial_ends_at
                  ? `Your 5-day trial ends ${formatDate(subscription.trial_ends_at) ?? 'soon'}.`
                    : activeSubscription
                      ? 'Your Pro tools are ready in this workspace.'
                      : 'Choose a billing interval to activate Pro access.'}
              </p>
            </div>
          </div>
        </section>

        {loading ? (
          <section aria-label="Loading membership details" className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface" />
            <div className="h-80 animate-pulse rounded-3xl border border-border bg-surface" />
          </section>
        ) : (
          <section className="grid items-start gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue">Designed for the next stage</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-ink">Vendari Pro</h2>
                  <p className="mt-1 text-sm text-text-secondary">A single membership for the tools that help you run with confidence.</p>
                </div>
                <span className="rounded-full border border-blue/20 bg-blue/5 px-3 py-1.5 text-xs font-semibold text-blue">One Pro plan</span>
              </div>

              <div className="mt-6 inline-flex max-w-full rounded-xl border border-border bg-bg p-1" role="group" aria-label="Choose billing interval">
                {(['monthly', 'yearly'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setBillingInterval(option)}
                    aria-pressed={billingInterval === option}
                    className={`min-h-11 rounded-lg px-4 text-sm font-semibold capitalize transition-colors ${billingInterval === option ? 'bg-ink text-white shadow-sm' : 'text-text-secondary hover:text-ink'}`}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <div className="mt-5 rounded-2xl border border-blue/15 bg-[linear-gradient(135deg,rgba(70,131,236,0.08),rgba(70,131,236,0.015)_55%,transparent)] p-5 sm:p-6">
                {selectedPlan ? (
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-sm font-medium text-text-secondary">{billingInterval === 'yearly' ? 'Billed annually' : 'Billed monthly'}</p>
                      <p className="mt-1 font-display text-4xl font-semibold tracking-tight text-ink tabular-nums">
                        {currency.format(selectedPlan.amount)}
                        <span className="ml-1 font-body text-base font-medium text-text-secondary">/ {billingInterval === 'yearly' ? 'year' : 'month'}</span>
                      </p>
                      {billingInterval === 'yearly' && annualSavings > 0 && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-positive">
                          <Check className="h-4 w-4" /> Save {currency.format(annualSavings)} vs monthly billing
                        </p>
                      )}
                    </div>
                    <div className="text-sm text-text-secondary sm:text-right">
                      <p className="inline-flex items-center gap-2"><CalendarDays className="h-4 w-4 text-blue" /> Securely billed by Paystack</p>
                      {subscription?.trial_active && <p className="mt-1">Your trial tools remain available during checkout.</p>}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary">Pricing for this interval is not available right now.</p>
                )}
              </div>

              <div className="mt-6">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-ink">Tools included with Pro</h3>
                    <p className="mt-1 text-sm text-text-secondary">Available features are based on the current plan configuration.</p>
                  </div>
                  <span className="hidden rounded-full bg-positive/10 px-2.5 py-1 text-xs font-semibold text-positive sm:inline-flex">
                    {availableFeatures.length} enabled
                  </span>
                </div>
                {availableFeatures.length ? (
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {availableFeatures.map(({ flag, title, description, icon: Icon }) => {
                      return (
                        <li key={flag} className="flex min-w-0 gap-3 rounded-2xl border border-border/80 bg-bg/70 p-3.5">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue/10 text-blue">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-ink">{title}</span>
                            <span className="mt-0.5 block text-xs leading-5 text-text-secondary">{description}</span>
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-sm text-text-secondary">Pro features are temporarily unavailable. Please reload this page later.</p>
                )}
              </div>

              {planLimits.length > 0 && (
                <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-text-muted">
                  Plan allowances: {planLimits.join(' · ')}.
                </p>
              )}

              {error && <p role="alert" className="mt-5 rounded-xl border border-negative/20 bg-negative/5 px-4 py-3 text-sm text-negative">{error}</p>}
              <LoadingButton
                onClick={startPayment}
                loading={loadingPayment}
                disabled={!businessId || !selectedPlan || Boolean(activeSubscription)}
                className="dashboard-primary mt-5 w-full justify-center gap-2"
              >
                {activeSubscription ? 'Vendari Pro is active' : subscription?.trial_active ? 'Continue with Pro' : 'Activate Vendari Pro'}
                {!activeSubscription && !loadingPayment && <ArrowRight className="h-4 w-4" />}
              </LoadingButton>
              <p className="mt-3 text-center text-xs leading-5 text-text-muted">
                {activeSubscription
                  ? 'Your active membership is verified by Vendari. Payment controls are managed securely through the current provider.'
                  : 'You will review the payment with Paystack before any charge is made.'}
              </p>
            </div>

            <aside className="space-y-4">
              <div className="rounded-3xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-positive/10 text-positive"><Check className="h-5 w-5" /></span>
                  <div>
                    <h2 className="font-display text-lg font-semibold text-ink">Built around your day</h2>
                    <p className="text-xs text-text-secondary">What Pro connects for you</p>
                  </div>
                </div>
                <div className="mt-5 space-y-4">
                  {[
                    ['See what is happening', 'Bring sales, stock, customer, and expense activity into a clearer view.'],
                    ['Move from insight to action', 'Use reporting and AI tools to spot patterns and decide what to do next.'],
                    ['Work together securely', 'Give invited teammates the role-based access they need.'],
                  ].map(([title, description], index) => (
                    <div key={title} className="flex gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-white">{index + 1}</span>
                      <div><h3 className="text-sm font-semibold text-ink">{title}</h3><p className="mt-1 text-xs leading-5 text-text-secondary">{description}</p></div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-border bg-bg p-5 sm:p-6">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck className="h-4 w-4 text-blue" /> Clear and secure billing</div>
                <p className="mt-2 text-sm leading-6 text-text-secondary">Payments are handled by Paystack. Your membership only changes after Vendari verifies a successful payment.</p>
                {subscription?.renews_at && (
                  <p className="mt-4 border-t border-border pt-3 text-xs text-text-muted">
                    <CalendarDays className="mr-1 inline h-3.5 w-3.5" /> Current billing date: {formatDate(subscription.renews_at) ?? 'Unavailable'}
                  </p>
                )}
              </div>
            </aside>
          </section>
        )}
      </main>
    </div>
  )
}
