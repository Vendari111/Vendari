'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  FileText,
  Lightbulb,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  getBusiness,
  getCustomers,
  getExpenses,
  getInsights,
  getInventory,
  getInvoices,
  getSales,
  getStorefrontSettings,
} from '@/app/actions/business'
import { getSubscription } from '@/app/actions/payment'
import { Skeleton } from '@/components/ui/skeleton'
import { getStorefrontUrl } from '@/lib/storefront'
import { toast } from 'sonner'

type DateRange = '7d' | '30d' | '90d' | 'custom'
type Business = { id: string; business_name: string; name?: string }
type Sale = {
  id: number | string
  product_name: string
  quantity: number
  total: number | string
  status?: string
  payment_method?: string
  sold_at: string
  customer?: number | string | null
}
type Expense = {
  id: number | string
  date: string
  category: string
  description?: string
  amount: number | string
  payment_method?: string
}
type Customer = {
  id: number | string
  name: string
  created_at?: string
  total_spent?: number | string
  order_count?: number
}
type Invoice = {
  id: number | string
  doc_number: string
  doc_type: 'invoice' | 'receipt'
  customer_name?: string | null
  status: 'paid' | 'unpaid' | 'partial'
  due_date?: string | null
  total: number | string
}
type InventoryItem = {
  id: number | string
  product_name: string
  quantity_in_stock: number
  reorder_level: number
}
type Insight = {
  id: number | string
  insight_type: string
  generated_at: string
  summary_text: string
  payload: Record<string, unknown>
}
type DashboardData = {
  sales: Sale[] | null
  expenses: Expense[] | null
  previousSales: Sale[] | null
  previousExpenses: Expense[] | null
  invoices: Invoice[] | null
  inventory: InventoryItem[] | null
  customers: Customer[] | null
  errors: string[]
}
type SupportingData = {
  insights: Insight[] | null
  subscription: {
    plan: string
    status: string
    renews_at: string | null
    trial_active: boolean
    trial_ends_at: string | null
  } | null
  storefront: { slug?: string; is_published?: boolean } | null
  errors: string[]
}

const currency = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
})
const compactCurrency = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const shortDate = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short' })
const fullDate = new Intl.DateTimeFormat('en-NG', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

function localIsoDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function offsetDate(date: Date, offset: number) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + offset)
  return copy
}

function dateFromIso(value: string) {
  return new Date(`${value}T00:00:00`)
}

function number(value: number | string | null | undefined) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatDate(value?: string | null) {
  if (!value) return 'Date unavailable'
  const date = value.length === 10 ? dateFromIso(value) : new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : shortDate.format(date)
}

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function rangeDates(range: DateRange, customStart: string, customEnd: string) {
  const end = range === 'custom' ? customEnd : localIsoDate(new Date())
  const days = range === '7d' ? 7 : range === '90d' ? 90 : 30
  const start = range === 'custom'
    ? customStart
    : localIsoDate(offsetDate(dateFromIso(end), -(days - 1)))
  const valid = Boolean(start && end && start <= end)
  const duration = valid
    ? Math.floor((dateFromIso(end).getTime() - dateFromIso(start).getTime()) / 86_400_000) + 1
    : 0
  return {
    start,
    end,
    duration,
    previousStart: valid ? localIsoDate(offsetDate(dateFromIso(start), -duration)) : '',
    previousEnd: valid ? localIsoDate(offsetDate(dateFromIso(start), -1)) : '',
    valid,
  }
}

function comparison(current: number, previous: number) {
  if (previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

function statusLabel(status?: string) {
  return status ? status.replaceAll('_', ' ') : 'Recorded'
}

function apiError(result: object, fallback: string) {
  return 'error' in result && typeof result.error === 'string' ? result.error : fallback
}

function OverviewSkeleton() {
  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 pb-12 pt-5 sm:px-6 md:px-8 md:pt-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-3"><Skeleton className="h-3 w-36" /><Skeleton className="h-9 w-80 max-w-full" /><Skeleton className="h-4 w-64 max-w-full" /></div>
        <Skeleton className="h-11 w-36" />
      </div>
      <div className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}</div>
      <div className="mt-5 grid gap-4 xl:grid-cols-[1.7fr_1fr]"><Skeleton className="h-[330px] rounded-xl" /><Skeleton className="h-[330px] rounded-xl" /></div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2"><Skeleton className="h-64 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div>
    </main>
  )
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-2xl border border-border/90 bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5 ${className}`}>{children}</section>
}

function PanelHeading({
  icon: Icon,
  title,
  subtitle,
  href,
  linkLabel = 'View all',
}: {
  icon: typeof ShoppingCart
  title: string
  subtitle?: string
  href?: string
  linkLabel?: string
}) {
  return (
    <div className="flex min-w-0 items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue/10 text-blue"><Icon className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold leading-6 text-ink">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs leading-5 text-text-muted">{subtitle}</p>}
        </div>
      </div>
      {href && <Link href={href} className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-semibold text-blue hover:text-ink">{linkLabel}<ArrowRight className="h-3.5 w-3.5" /></Link>}
    </div>
  )
}

function MetricCard({
  label,
  amount,
  icon: Icon,
  previous,
  format = 'money',
  loading,
  invertTrend = false,
}: {
  label: string
  amount?: number
  icon: typeof Wallet
  previous?: number
  format?: 'money' | 'count'
  loading: boolean
  invertTrend?: boolean
}) {
  const change = amount === undefined || previous === undefined ? null : comparison(amount, previous)
  const difference = amount === undefined || previous === undefined ? null : amount - previous
  const favorableChange = change === null ? false : invertTrend ? change < 0 : change >= 0
  const value = amount === undefined
    ? 'Unavailable'
    : format === 'money' ? currency.format(amount) : amount.toLocaleString('en-NG')

  return (
    <article className="min-w-0 rounded-2xl border border-border/90 bg-surface p-3 shadow-[var(--shadow-card)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-[11px] font-medium text-text-secondary sm:text-sm">{label}</p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue/10 text-blue sm:h-9 sm:w-9 sm:rounded-xl"><Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /></span>
      </div>
      {loading ? <Skeleton className="mt-4 h-7 w-28 max-w-full" /> : (
        <p className="mt-4 truncate font-mono text-[clamp(1.12rem,2vw,1.65rem)] font-semibold leading-tight tracking-tight text-ink tabular-nums" title={value}>{value}</p>
      )}
      <p className="mt-2 flex min-h-4 items-center gap-1 text-[11px] leading-4 text-text-muted">
        {change !== null && difference !== null ? (
          <>
            {change >= 0 ? <ArrowUpRight className={`h-3.5 w-3.5 ${favorableChange ? 'text-positive' : 'text-negative'}`} /> : <ArrowDownRight className={`h-3.5 w-3.5 ${favorableChange ? 'text-positive' : 'text-negative'}`} />}
            <span className={favorableChange ? 'font-semibold text-positive' : 'font-semibold text-negative'}>{`${Math.abs(change).toFixed(1)}%`}</span>
            <span>vs previous period</span>
          </>
        ) : amount === undefined ? (
          <span>Data could not be loaded</span>
        ) : previous === undefined ? (
          <span>Selected period</span>
        ) : (
          <span>No activity in previous period</span>
        )}
      </p>
    </article>
  )
}

export default function DashboardPage() {
  const today = useMemo(() => localIsoDate(new Date()), [])
  const [range, setRange] = useState<DateRange>('30d')
  const [customStart, setCustomStart] = useState(() => localIsoDate(offsetDate(new Date(), -29)))
  const [customEnd, setCustomEnd] = useState(today)
  const [business, setBusiness] = useState<Business | null>(null)
  const [businessLoading, setBusinessLoading] = useState(true)
  const [businessError, setBusinessError] = useState('')
  const [data, setData] = useState<DashboardData | null>(null)
  const [supporting, setSupporting] = useState<SupportingData>({
    insights: null,
    subscription: null,
    storefront: null,
    errors: [],
  })
  const [supportingLoading, setSupportingLoading] = useState(true)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const requestId = useRef(0)
  const hasLoadedData = useRef(false)
  const dates = useMemo(() => rangeDates(range, customStart, customEnd), [range, customStart, customEnd])

  const refresh = useCallback(() => setRefreshKey((current) => current + 1), [])

  useEffect(() => {
    let active = true
    getBusiness()
      .then((result) => {
        if (active) setBusiness(result)
      })
      .catch((error: unknown) => {
        if (active) setBusinessError(error instanceof Error ? error.message : 'We could not load your business.')
      })
      .finally(() => {
        if (active) setBusinessLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!business) return
    if (!dates.valid) {
      setLoading(false)
      setRefreshing(false)
      return
    }
    let active = true
    const currentRequest = ++requestId.current
    setLoading(true)
    setRefreshing(hasLoadedData.current)

    Promise.all([
      getSales(business.id, dates.start, dates.end),
      getExpenses(business.id, dates.start, dates.end),
      getSales(business.id, dates.previousStart, dates.previousEnd),
      getExpenses(business.id, dates.previousStart, dates.previousEnd),
      getInvoices(business.id),
      getInventory(business.id),
      getCustomers(business.id),
    ]).then(([salesResult, expensesResult, previousSalesResult, previousExpensesResult, invoicesResult, inventoryResult, customersResult]) => {
      if (!active || requestId.current !== currentRequest) return
      const errors: string[] = []
      if (!salesResult.success) errors.push(`Sales: ${apiError(salesResult, 'Unavailable')}`)
      if (!expensesResult.success) errors.push(`Expenses: ${apiError(expensesResult, 'Unavailable')}`)
      if (!previousSalesResult.success) errors.push(`Previous sales: ${apiError(previousSalesResult, 'Unavailable')}`)
      if (!previousExpensesResult.success) errors.push(`Previous expenses: ${apiError(previousExpensesResult, 'Unavailable')}`)
      if (!invoicesResult.success) errors.push(`Invoices: ${apiError(invoicesResult, 'Unavailable')}`)
      if (!inventoryResult.success) errors.push(`Inventory: ${apiError(inventoryResult, 'Unavailable')}`)
      if (!customersResult.success) errors.push(`Customers: ${apiError(customersResult, 'Unavailable')}`)
      setData({
        sales: salesResult.success ? salesResult.data as Sale[] : null,
        expenses: expensesResult.success ? expensesResult.data as Expense[] : null,
        previousSales: previousSalesResult.success ? previousSalesResult.data as Sale[] : null,
        previousExpenses: previousExpensesResult.success ? previousExpensesResult.data as Expense[] : null,
        invoices: invoicesResult.success ? invoicesResult.data as Invoice[] : null,
        inventory: inventoryResult.success ? inventoryResult.data as InventoryItem[] : null,
        customers: customersResult.success ? customersResult.data as Customer[] : null,
        errors,
      })
      hasLoadedData.current = true
    }).catch((error: unknown) => {
      if (active && requestId.current === currentRequest) {
        setData({
          sales: null,
          expenses: null,
          previousSales: null,
          previousExpenses: null,
          invoices: null,
          inventory: null,
          customers: null,
          errors: [error instanceof Error ? error.message : 'Dashboard data could not be loaded.'],
        })
      }
    }).finally(() => {
      if (active && requestId.current === currentRequest) {
        setLoading(false)
        setRefreshing(false)
      }
    })

    return () => { active = false }
  }, [business, dates.start, dates.end, dates.previousStart, dates.previousEnd, dates.valid, refreshKey])

  useEffect(() => {
    if (!business) return
    let active = true
    setSupportingLoading(true)
    Promise.all([
      getInsights(business.id),
      getSubscription(business.id),
      getStorefrontSettings(business.id),
    ]).then(([insightResult, subscriptionResult, storefrontResult]) => {
      if (!active) return
      const errors: string[] = []
      if (!insightResult.success) errors.push(`Insights: ${apiError(insightResult, 'Unavailable')}`)
      if (!subscriptionResult.success) errors.push(`Membership: ${apiError(subscriptionResult, 'Unavailable')}`)
      if (!storefrontResult.success) errors.push(`Storefront: ${apiError(storefrontResult, 'Unavailable')}`)
      setSupporting({
        insights: insightResult.success ? insightResult.data as Insight[] : null,
        subscription: subscriptionResult.success ? subscriptionResult.data ?? null : null,
        storefront: storefrontResult.success ? storefrontResult.data : null,
        errors,
      })
    }).catch((error: unknown) => {
      if (active) setSupporting((current) => ({
        ...current,
        errors: [...current.errors, error instanceof Error ? error.message : 'Some business details are unavailable.'],
      }))
    }).finally(() => {
      if (active) setSupportingLoading(false)
    })
    return () => { active = false }
  }, [business, refreshKey])

  useEffect(() => {
    const handleReturn = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    window.addEventListener('focus', handleReturn)
    window.addEventListener('pageshow', handleReturn)
    document.addEventListener('visibilitychange', handleReturn)
    return () => {
      window.removeEventListener('focus', handleReturn)
      window.removeEventListener('pageshow', handleReturn)
      document.removeEventListener('visibilitychange', handleReturn)
    }
  }, [refresh])

  const sales = data?.sales ?? null
  const expenses = data?.expenses ?? null
  const previousSales = data?.previousSales ?? null
  const previousExpenses = data?.previousExpenses ?? null
  const invoices = data?.invoices ?? null
  const inventory = data?.inventory ?? null
  const customers = data?.customers ?? null
  const currentSalesTotal = sales?.reduce((sum, sale) => sum + number(sale.total), 0) ?? 0
  const currentExpenseTotal = expenses?.reduce((sum, expense) => sum + number(expense.amount), 0) ?? 0
  const currentProfit = currentSalesTotal - currentExpenseTotal
  const previousSalesTotal = previousSales?.reduce((sum, sale) => sum + number(sale.total), 0)
  const previousExpenseTotal = previousExpenses?.reduce((sum, expense) => sum + number(expense.amount), 0)
  const previousProfit = previousSalesTotal !== undefined && previousExpenseTotal !== undefined
    ? previousSalesTotal - previousExpenseTotal
    : undefined
  const groupedSales = useMemo(() => {
    const totals = new Map<string, number>()
    for (const sale of sales ?? []) {
      const day = sale.sold_at.slice(0, 10)
      totals.set(day, (totals.get(day) ?? 0) + number(sale.total))
    }
    if (!dates.valid) return []
    const bucketDays = dates.duration > 90 ? 7 : 1
    return Array.from({ length: Math.ceil(dates.duration / bucketDays) }, (_, index) => {
      const bucketStart = localIsoDate(offsetDate(dateFromIso(dates.start), index * bucketDays))
      const bucketLength = Math.min(bucketDays, dates.duration - index * bucketDays)
      const bucketEnd = localIsoDate(offsetDate(dateFromIso(bucketStart), bucketLength - 1))
      let amount = 0
      for (let offset = 0; offset < bucketLength; offset += 1) {
        const day = localIsoDate(offsetDate(dateFromIso(bucketStart), offset))
        amount += totals.get(day) ?? 0
      }
      return {
        day: bucketStart,
        label: bucketDays === 1 ? formatDate(bucketStart) : `${formatDate(bucketStart)}–${formatDate(bucketEnd)}`,
        amount,
      }
    })
  }, [sales, dates.start, dates.duration, dates.valid])
  const topProducts = useMemo(() => {
    const grouped = new Map<string, { revenue: number; quantity: number }>()
    for (const sale of sales ?? []) {
      const current = grouped.get(sale.product_name) ?? { revenue: 0, quantity: 0 }
      current.revenue += number(sale.total)
      current.quantity += number(sale.quantity)
      grouped.set(sale.product_name, current)
    }
    return [...grouped.entries()]
      .map(([name, values]) => ({ name, ...values }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4)
  }, [sales])
  const expenseGroups = useMemo(() => {
    const grouped = new Map<string, number>()
    for (const expense of expenses ?? []) {
      grouped.set(expense.category || 'Other', (grouped.get(expense.category || 'Other') ?? 0) + number(expense.amount))
    }
    return [...grouped.entries()].map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount).slice(0, 3)
  }, [expenses])
  const recentSales = useMemo(
    () => [...(sales ?? [])].sort((a, b) => new Date(b.sold_at).getTime() - new Date(a.sold_at).getTime()).slice(0, 5),
    [sales],
  )
  const recentCustomers = useMemo(
    () => [...(customers ?? [])].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()).slice(0, 4),
    [customers],
  )
  const outOfStock = inventory?.filter((item) => number(item.quantity_in_stock) <= 0) ?? []
  const lowStock = inventory?.filter((item) => number(item.quantity_in_stock) > 0 && number(item.quantity_in_stock) <= number(item.reorder_level)) ?? []
  const openInvoices = invoices?.filter((invoice) => invoice.doc_type === 'invoice' && invoice.status !== 'paid') ?? []
  const overdueInvoices = openInvoices.filter((invoice) => Boolean(invoice.due_date && invoice.due_date < today))
  const dueInvoices = openInvoices.filter((invoice) => !invoice.due_date || invoice.due_date >= today)
  const insight = supporting.insights?.[0]
  const supplementaryErrors = supporting.errors.filter((error) => !error.startsWith('Insights:'))
  const storefrontUnavailable = supplementaryErrors.some((error) => error.startsWith('Storefront:'))
  const maxProductRevenue = Math.max(...topProducts.map((product) => product.revenue), 0)
  const maxCategoryExpense = Math.max(...expenseGroups.map((group) => group.amount), 0)
  const chartTickInterval = Math.max(0, Math.floor(groupedSales.length / 7) - 1)
  const businessName = business?.business_name || business?.name || 'your business'
  const rangeTitle = range === 'custom'
    ? `${formatDate(dates.start)} – ${formatDate(dates.end)}`
    : range === '7d' ? 'Last 7 days' : range === '90d' ? 'Last 90 days' : 'Last 30 days'

  const copyStorefrontLink = async () => {
    if (!supporting.storefront?.slug) return
    const url = getStorefrontUrl(supporting.storefront.slug, true)
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Store link copied')
    } catch {
      toast.error('Could not copy the store link')
    }
  }

  if (businessLoading || (business && loading && !data)) return <OverviewSkeleton />

  if (businessError || !business) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-3xl items-center px-4 py-10 sm:px-6">
        <Panel className="w-full p-6 text-center sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue/10 text-blue"><Boxes className="h-6 w-6" /></span>
          <h1 className="mt-4 font-display text-2xl font-semibold text-ink">{businessError ? 'Your workspace could not load' : 'Set up your business'}</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-text-secondary">{businessError || 'Add your business details to start bringing sales, stock, and customers into one view.'}</p>
          <Link href="/dashboard/settings" className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-white">Open business settings<ArrowRight className="h-4 w-4" /></Link>
        </Panel>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-7 md:px-8 md:pb-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue sm:text-[11px]">{fullDate.format(new Date())}</p>
          <h1 className="mt-1 font-display text-[clamp(1.7rem,3.4vw,2.4rem)] font-semibold leading-tight tracking-[-0.035em] text-ink">
            {greeting()}, {businessName}.
          </h1>
          <p className="mt-1.5 text-sm text-text-secondary">A clear view of what’s happening in your business.</p>
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:items-end">
          <label htmlFor="dashboard-range" className="sr-only">Choose dashboard date range</label>
          <div className="flex min-h-11 items-center gap-2 self-start rounded-xl border border-border bg-surface px-3 shadow-sm sm:self-auto">
            <CalendarDays className="h-4 w-4 shrink-0 text-blue" />
            <select
              id="dashboard-range"
              value={range}
              onChange={(event) => setRange(event.target.value as DateRange)}
              className="min-h-10 min-w-0 cursor-pointer border-0 bg-transparent pr-5 text-sm font-semibold text-ink outline-none focus:ring-0"
            >
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="custom">Custom range</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none -ml-6 h-3.5 w-3.5 text-text-muted" />
          </div>
          {range === 'custom' && (
            <div className="grid w-full grid-cols-2 gap-2 sm:w-auto">
              <label className="sr-only" htmlFor="dashboard-start-date">Start date</label>
              <input id="dashboard-start-date" type="date" value={customStart} max={customEnd || today} onChange={(event) => setCustomStart(event.target.value)} className="dashboard-input min-w-0 px-2 text-xs" />
              <label className="sr-only" htmlFor="dashboard-end-date">End date</label>
              <input id="dashboard-end-date" type="date" value={customEnd} min={customStart} max={today} onChange={(event) => setCustomEnd(event.target.value)} className="dashboard-input min-w-0 px-2 text-xs" />
            </div>
          )}
        </div>
      </header>

      {!dates.valid && range === 'custom' && (
        <p role="alert" className="mt-4 rounded-xl border border-warning/25 bg-warning/5 px-4 py-3 text-sm text-warning">Choose a valid date range with the start date on or before the end date.</p>
      )}

      {data?.errors.length ? (
        <div role="alert" className="mt-5 flex flex-col gap-3 rounded-xl border border-warning/25 bg-warning/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2 text-sm text-text-secondary"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><p>Some dashboard data could not be loaded: {data.errors.join(' · ')}</p></div>
          <button type="button" onClick={refresh} className="inline-flex min-h-10 shrink-0 items-center gap-2 self-start text-sm font-semibold text-blue sm:self-auto"><RefreshCw className="h-4 w-4" />Try again</button>
        </div>
      ) : null}

      <section aria-label={`Business performance for ${rangeTitle}`} className="mt-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold text-ink">{rangeTitle} at a glance</h2>
          {refreshing && <span className="flex items-center gap-1.5 text-xs text-text-muted"><RefreshCw className="h-3.5 w-3.5 animate-spin" />Updating</span>}
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard label="Sales" amount={sales === null ? undefined : currentSalesTotal} icon={CircleDollarSign} previous={previousSales === null ? undefined : previousSalesTotal} loading={loading && !data} />
          <MetricCard label="Expenses" amount={expenses === null ? undefined : currentExpenseTotal} icon={Receipt} previous={previousExpenses === null ? undefined : previousExpenseTotal} loading={loading && !data} invertTrend />
          <MetricCard label="Profit" amount={sales === null || expenses === null ? undefined : currentProfit} icon={Wallet} previous={previousProfit} loading={loading && !data} />
          <MetricCard label="Orders" amount={sales?.length} icon={ShoppingCart} format="count" previous={previousSales?.length} loading={loading && !data} />
        </div>
      </section>

      <section className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(290px,0.9fr)]" aria-label="Sales and expenses">
        <Panel>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <PanelHeading icon={ShoppingBag} title="Sales performance" subtitle={`${sales?.length ?? '—'} recorded orders · ${rangeTitle.toLowerCase()}`} />
            <Link href="/dashboard/reports" className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-blue hover:text-ink">Explore reports<ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <p className="font-mono text-xl font-semibold tracking-tight text-ink tabular-nums sm:text-2xl">{sales ? currency.format(currentSalesTotal) : 'Unavailable'}</p>
            <span className="text-xs text-text-muted">sales</span>
          </div>
          <div className="mt-2 h-[190px] w-full min-w-0 sm:h-[235px]">
            {loading && !data ? <Skeleton className="h-full w-full" /> : sales === null ? (
              <div className="flex h-full items-center justify-center rounded-xl bg-bg px-4 text-center text-sm text-text-secondary">Sales data is unavailable for this period.</div>
            ) : sales.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-xl bg-bg px-4 text-center">
                <ShoppingCart className="h-7 w-7 text-text-muted" />
                <p className="mt-2 text-sm font-semibold text-ink">No sales in this period</p>
                <p className="mt-1 text-xs text-text-secondary">Record a sale to see your trend.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={groupedSales} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
                  <defs>
                    <linearGradient id="dashboard-sales-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4683EC" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#4683EC" stopOpacity={0.015} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#E3E8F1" strokeDasharray="3 5" vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} interval={chartTickInterval} minTickGap={14} tick={{ fill: '#8792A2', fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} width={56} tick={{ fill: '#8792A2', fontSize: 10 }} tickFormatter={(value: number) => compactCurrency.format(value)} />
                  <Tooltip
                    contentStyle={{ border: '1px solid #E3E8F1', borderRadius: 12, boxShadow: '0 8px 28px rgb(6 18 43 / 10%)', fontSize: 12 }}
                    labelStyle={{ color: '#4B5768', marginBottom: 4 }}
                    formatter={(value) => [currency.format(number(value as number)), 'Sales']}
                  />
                  <Area type="monotone" dataKey="amount" stroke="#4683EC" strokeWidth={2.5} fill="url(#dashboard-sales-fill)" activeDot={{ r: 4, strokeWidth: 0 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>

        <Panel className="flex flex-col">
          <PanelHeading icon={Wallet} title="Profit & expenses" subtitle={`Based on recorded activity · ${rangeTitle.toLowerCase()}`} />
          <div className="mt-5 rounded-xl bg-bg p-4">
            <div className="flex items-start justify-between gap-3">
              <div><p className="text-xs font-medium text-text-secondary">Profit · sales less expenses</p><p className="mt-1 font-mono text-xl font-semibold tracking-tight text-ink tabular-nums">{sales === null || expenses === null ? 'Unavailable' : currency.format(currentProfit)}</p></div>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${currentProfit >= 0 ? 'bg-positive/10 text-positive' : 'bg-negative/10 text-negative'}`}>{currentProfit >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}</span>
            </div>
            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1.5 flex justify-between gap-2 text-xs"><span className="text-text-secondary">Sales</span><span className="font-mono font-medium text-ink">{sales ? compactCurrency.format(currentSalesTotal) : 'Unavailable'}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-blue" style={{ width: `${currentSalesTotal > 0 ? 100 : 0}%` }} /></div>
              </div>
              <div>
                <div className="mb-1.5 flex justify-between gap-2 text-xs"><span className="text-text-secondary">Expenses</span><span className="font-mono font-medium text-ink">{expenses ? compactCurrency.format(currentExpenseTotal) : 'Unavailable'}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-warning" style={{ width: `${currentSalesTotal > 0 ? Math.min((currentExpenseTotal / currentSalesTotal) * 100, 100) : currentExpenseTotal > 0 ? 100 : 0}%` }} /></div>
              </div>
            </div>
          </div>
          <div className="mt-4 flex-1">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs font-semibold text-ink">Largest expense categories</p>
              <Link href="/dashboard/expenses" className="text-xs font-semibold text-blue">Expense history</Link>
            </div>
            {expenses === null ? <p className="py-3 text-xs text-text-secondary">Expense details are unavailable.</p> : expenseGroups.length ? (
              <div className="space-y-3">
                {expenseGroups.map(({ category, amount }) => (
                  <div key={category} className="min-w-0">
                    <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                      <span className="truncate text-text-secondary">{category}</span>
                      <span className="shrink-0 font-mono font-medium text-ink">{currency.format(amount)}</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-blue/65" style={{ width: `${maxCategoryExpense > 0 ? (amount / maxCategoryExpense) * 100 : 0}%` }} /></div>
                  </div>
                ))}
              </div>
            ) : <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-text-secondary">No expense entries in this period.</p>}
          </div>
        </Panel>
      </section>

      <section className="mt-4" aria-labelledby="attention-heading">
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue">Next best actions</p>
            <h2 id="attention-heading" className="mt-1 font-display text-lg font-semibold text-ink">Business attention</h2>
          </div>
          <Link href="/dashboard/inventory" className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-blue">Open inventory<ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <div className="grid min-w-0 gap-3 xl:grid-cols-3">
          <Panel className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-negative/10 text-negative"><Package className="h-4 w-4" /></span><h3 className="text-sm font-semibold text-ink">Out of stock</h3></div>
              <span className="font-mono text-sm font-semibold text-ink">{inventory === null ? '—' : outOfStock.length}</span>
            </div>
            {inventory === null ? <p className="mt-3 text-xs text-text-secondary">Inventory data is unavailable.</p> : outOfStock.length ? (
              <div className="mt-3 space-y-2">
                {outOfStock.slice(0, 2).map((item) => <Link key={item.id} href="/dashboard/inventory" className="flex min-h-10 items-center justify-between gap-2 rounded-lg bg-negative/[0.045] px-3 text-xs"><span className="truncate font-medium text-ink">{item.product_name}</span><span className="shrink-0 font-semibold text-negative">Restock</span></Link>)}
                {outOfStock.length > 2 && <Link href="/dashboard/inventory" className="inline-flex min-h-8 items-center text-xs font-semibold text-blue">See {outOfStock.length - 2} more</Link>}
              </div>
            ) : <p className="mt-3 text-xs text-text-secondary">Nothing is completely out of stock.</p>}
          </Panel>

          <Panel className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warning/10 text-warning"><AlertTriangle className="h-4 w-4" /></span><h3 className="text-sm font-semibold text-ink">Running low</h3></div>
              <span className="font-mono text-sm font-semibold text-ink">{inventory === null ? '—' : lowStock.length}</span>
            </div>
            {inventory === null ? <p className="mt-3 text-xs text-text-secondary">Inventory data is unavailable.</p> : lowStock.length ? (
              <div className="mt-3 space-y-2">
                {lowStock.slice(0, 2).map((item) => <Link key={item.id} href="/dashboard/inventory" className="flex min-h-10 items-center justify-between gap-2 rounded-lg bg-warning/[0.055] px-3 text-xs"><span className="truncate font-medium text-ink">{item.product_name}</span><span className="shrink-0 font-mono text-warning">{item.quantity_in_stock} left</span></Link>)}
                {lowStock.length > 2 && <Link href="/dashboard/inventory" className="inline-flex min-h-8 items-center text-xs font-semibold text-blue">See {lowStock.length - 2} more</Link>}
              </div>
            ) : <p className="mt-3 text-xs text-text-secondary">Your stock is above its reorder levels.</p>}
          </Panel>

          <Panel className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue/10 text-blue"><FileText className="h-4 w-4" /></span><h3 className="text-sm font-semibold text-ink">Invoices to follow up</h3></div>
              <span className="font-mono text-sm font-semibold text-ink">{invoices === null ? '—' : openInvoices.length}</span>
            </div>
            {invoices === null ? <p className="mt-3 text-xs text-text-secondary">Invoice data is unavailable.</p> : openInvoices.length ? (
              <div className="mt-3 space-y-2">
                {overdueInvoices.slice(0, 2).map((invoice) => <Link key={invoice.id} href="/dashboard/invoices" className="flex min-h-10 items-center justify-between gap-2 rounded-lg bg-negative/[0.045] px-3 text-xs"><span className="min-w-0 truncate"><span className="font-semibold text-ink">{invoice.doc_number}</span><span className="ml-1 text-text-muted">{invoice.customer_name || 'Customer'}</span></span><span className="shrink-0 font-semibold text-negative">Overdue</span></Link>)}
                {dueInvoices.slice(0, Math.max(0, 2 - overdueInvoices.length)).map((invoice) => <Link key={invoice.id} href="/dashboard/invoices" className="flex min-h-10 items-center justify-between gap-2 rounded-lg bg-warning/[0.055] px-3 text-xs"><span className="min-w-0 truncate"><span className="font-semibold text-ink">{invoice.doc_number}</span><span className="ml-1 text-text-muted">{invoice.customer_name || 'Customer'}</span></span><span className="shrink-0 font-medium text-warning">{invoice.status === 'partial' ? 'Partial' : 'Unpaid'}</span></Link>)}
                {openInvoices.length > 2 && <Link href="/dashboard/invoices" className="inline-flex min-h-8 items-center text-xs font-semibold text-blue">Review all {openInvoices.length}</Link>}
              </div>
            ) : <p className="mt-3 flex items-center gap-2 text-xs text-text-secondary"><Check className="h-4 w-4 text-positive" />No unpaid invoices to follow up.</p>}
          </Panel>
        </div>
      </section>

      <section className="mt-4 grid min-w-0 gap-4 xl:grid-cols-2" aria-label="Products and recent activity">
        <Panel>
          <PanelHeading icon={Package} title="Top-selling products" subtitle={`Ranked by recorded sales revenue · ${rangeTitle.toLowerCase()}`} href="/dashboard/reports" />
          {sales === null ? <p className="mt-5 text-sm text-text-secondary">Product sales are unavailable.</p> : topProducts.length ? (
            <div className="mt-5 space-y-4">
              {topProducts.map((product, index) => (
                <div key={product.name} className="flex min-w-0 items-center gap-3">
                  <span className="w-5 shrink-0 font-mono text-xs text-text-muted">{String(index + 1).padStart(2, '0')}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate text-sm font-semibold text-ink">{product.name}</p>
                      <p className="shrink-0 font-mono text-xs font-medium text-ink">{currency.format(product.revenue)}</p>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-brand-gradient" style={{ width: `${maxProductRevenue > 0 ? (product.revenue / maxProductRevenue) * 100 : 0}%` }} /></div>
                      <span className="shrink-0 text-[10px] text-text-muted">{product.quantity} sold</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : <div className="mt-5 rounded-xl border border-dashed border-border px-4 py-8 text-center"><Package className="mx-auto h-6 w-6 text-text-muted" /><p className="mt-2 text-sm font-medium text-ink">No product sales in this period</p></div>}
        </Panel>

        <Panel>
          <PanelHeading icon={Clock3} title="Recent sales" subtitle="Latest recorded transactions in this period" href="/dashboard/sales" />
          {sales === null ? <p className="mt-5 text-sm text-text-secondary">Recent sales are unavailable.</p> : recentSales.length ? (
            <div className="mt-4 divide-y divide-border/80">
              {recentSales.map((sale) => (
                <Link key={sale.id} href="/dashboard/sales" className="flex min-h-[58px] min-w-0 items-center gap-3 py-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bg text-blue"><ShoppingCart className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{sale.product_name}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-text-muted">{sale.customer ? `${customers?.find((customer) => String(customer.id) === String(sale.customer))?.name || 'Customer'} · ` : ''}{formatDate(sale.sold_at)} · Qty {sale.quantity} · {statusLabel(sale.status)}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs font-semibold text-ink sm:text-sm">{currency.format(number(sale.total))}</span>
                </Link>
              ))}
            </div>
          ) : <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-8 text-center"><ShoppingCart className="mx-auto h-6 w-6 text-text-muted" /><p className="mt-2 text-sm font-medium text-ink">No recent transactions</p><Link href="/dashboard/sales" className="mt-2 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-blue">Record a sale<ArrowRight className="h-3.5 w-3.5" /></Link></div>}
        </Panel>
      </section>

      <section className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]" aria-label="Customer activity and AI insights">
        <Panel>
          <PanelHeading icon={Users} title="Customer activity" subtitle={customers === null ? 'Customer records unavailable' : `${customers.length.toLocaleString()} customer profiles`} href="/dashboard/customers" />
          {customers === null ? <p className="mt-5 text-sm text-text-secondary">Customer activity could not be loaded.</p> : recentCustomers.length ? (
            <div className="mt-4 divide-y divide-border/80">
              {recentCustomers.map((customer) => (
                <Link key={customer.id} href="/dashboard/customers" className="flex min-h-[54px] items-center gap-3 py-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue/10 text-xs font-bold text-blue">{customer.name.trim().slice(0, 1).toUpperCase() || 'C'}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink">{customer.name}</span><span className="mt-0.5 block text-[11px] text-text-muted">{customer.order_count ?? 0} orders · Added {formatDate(customer.created_at)}</span></span>
                  <span className="shrink-0 font-mono text-xs text-text-secondary">{currency.format(number(customer.total_spent))}</span>
                </Link>
              ))}
            </div>
          ) : <p className="mt-5 rounded-xl border border-dashed border-border px-4 py-7 text-center text-sm text-text-secondary">New customer activity will appear here.</p>}
        </Panel>

        <Panel className="overflow-hidden border-ink bg-ink text-white">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue/15 text-blue"><Sparkles className="h-5 w-5" /></span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-blue">Vendari intelligence</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-white">Business insight</h2>
              </div>
            </div>
            <Link href="/dashboard/ask" className="inline-flex min-h-9 shrink-0 items-center gap-1 self-start text-xs font-semibold text-white/75 hover:text-white">Ask Vendari<ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          {insight ? (
            <>
              <p className="mt-5 max-w-3xl text-base font-medium leading-7 text-white">{insight.summary_text}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs text-white/55">
                <span className="inline-flex items-center gap-1.5"><Lightbulb className="h-3.5 w-3.5 text-blue" />Based on recorded business data</span>
                <span>Generated {formatDate(insight.generated_at)}</span>
              </div>
            </>
          ) : supporting.errors.some((error) => error.startsWith('Insights:')) ? (
            <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm leading-6 text-white/70">{supporting.errors.find((error) => error.startsWith('Insights:'))}</p>
          ) : supportingLoading ? (
            <div className="mt-5 space-y-2" role="status" aria-label="Loading business insights">
              <Skeleton className="h-4 w-full bg-white/10" />
              <Skeleton className="h-4 w-4/5 bg-white/10" />
            </div>
          ) : (
            <p className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-sm leading-6 text-white/70">Your business insights will appear here when they’re available. Vendari only shows summaries created from your business records.</p>
          )}
        </Panel>
      </section>

      <footer className="mt-4 flex flex-col gap-3 rounded-2xl border border-border/90 bg-surface p-4 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${storefrontUnavailable ? 'bg-text-muted' : supporting.storefront?.is_published ? 'bg-positive' : 'bg-warning'}`} />
          <span className="min-w-0">
            <span className="block text-xs font-semibold text-ink">Online storefront</span>
            <span className="block truncate text-[11px] text-text-muted">{storefrontUnavailable ? 'Storefront status is unavailable' : supporting.storefront?.slug ? (supporting.storefront.is_published ? 'Published and visible to customers' : 'Ready to review and publish') : 'Set up a shareable place for customers to shop'}</span>
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {supporting.storefront?.slug && <button type="button" onClick={copyStorefrontLink} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-text-secondary hover:bg-bg"><ShoppingBag className="h-3.5 w-3.5" />Copy store link</button>}
          <Link href="/dashboard/storefront" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-ink px-3 text-xs font-semibold text-white hover:bg-ink-soft">Manage storefront<ArrowRight className="h-3.5 w-3.5" /></Link>
          <Link href="/dashboard/settings/billing" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold text-blue hover:bg-blue/5">
            {supporting.subscription ? `${supporting.subscription.plan} plan` : supplementaryErrors.some((error) => error.startsWith('Membership:')) ? 'Membership unavailable' : 'Membership'}
          </Link>
        </div>
      </footer>
      {supplementaryErrors.length > 0 && (
        <div role="status" className="mt-3 flex flex-col gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-text-secondary sm:flex-row sm:items-center sm:justify-between">
          <span>{supplementaryErrors.join(' · ')}</span>
          <button type="button" onClick={refresh} className="inline-flex min-h-9 shrink-0 items-center gap-1 self-start font-semibold text-blue sm:self-auto"><RefreshCw className="h-3.5 w-3.5" />Retry</button>
        </div>
      )}
    </main>
  )
}
