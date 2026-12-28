'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Clock3, Search, ShoppingBag } from 'lucide-react'
import { getBusiness } from '@/app/actions/business'
import { getStorefrontOrders } from '@/app/actions/storefront'
import { PageSkeleton } from '@/components/ui/skeleton'
import { PageHeader } from '@/components/dashboard/PageHeader'
import { Input } from '@/components/ui/input'

function PayoutBadge({ status }: { status: 'pending' | 'settled' | 'failed' }) {
  if (status === 'settled') return <span className="inline-flex items-center gap-1 rounded-full bg-positive/10 px-2.5 py-1 text-xs font-semibold text-positive"><CheckCircle2 className="h-3.5 w-3.5" />Paid to your account</span>
  if (status === 'failed') return <span className="inline-flex items-center gap-1 rounded-full bg-negative/10 px-2.5 py-1 text-xs font-semibold text-negative"><AlertTriangle className="h-3.5 w-3.5" />Payout failed</span>
  return <span title="Payouts typically arrive within 1 business day" className="inline-flex items-center gap-1 rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning"><Clock3 className="h-3.5 w-3.5" />Payout pending</span>
}

function PaymentBadge({ status }: { status: string }) {
  if (status === 'paid') return <span className="rounded-full bg-positive/10 px-2.5 py-1 text-xs font-semibold text-positive">Payment confirmed</span>
  if (status === 'cancelled') return <span className="rounded-full bg-negative/10 px-2.5 py-1 text-xs font-semibold text-negative">Cancelled</span>
  if (status === 'pending_whatsapp') return <span className="rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning">Awaiting WhatsApp order</span>
  return <span className="rounded-full bg-warning/10 px-2.5 py-1 text-xs font-semibold text-warning">Awaiting payment</span>
}

export default function StorefrontOrdersPage() {
  const [orders, setOrders] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')

  useEffect(() => {
    getBusiness().then(async (business) => {
      if (!business) return
      const result = await getStorefrontOrders(String(business.id))
      if (result.success) setOrders(result.data)
      else setError(result.error)
    }).catch(() => setError('Unable to load storefront orders.')).finally(() => setLoading(false))
  }, [])

  const filteredOrders = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return orders.filter((order) => {
      const matchesQuery = !normalized || String(order.id).includes(normalized) || (order.customer_name || '').toLowerCase().includes(normalized) || (order.line_items || []).some((item: any) => item.product_name.toLowerCase().includes(normalized))
      return matchesQuery && (status === 'all' || order.status === status)
    })
  }, [orders, query, status])

  if (loading) return <PageSkeleton rows={5} />
  return <main className="dashboard-page"><div className="mx-auto max-w-6xl space-y-6">
    <PageHeader eyebrow="Storefront · operations" title="Orders" description="Customer payment and payout settlement are tracked separately." />
    {error ? <div className="rounded-xl border border-negative/20 bg-surface p-6 text-sm text-negative" role="alert">{error}</div> : orders.length === 0 ? <div className="dashboard-empty rounded-xl border border-dashed border-border bg-surface"><ShoppingBag className="h-8 w-8 text-blue" /><p>No storefront orders yet.</p><p className="text-sm text-text-muted">Orders from your published store will appear here after checkout.</p></div> : <>
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-3 sm:flex-row">
        <label className="relative min-w-0 flex-1"><span className="sr-only">Search orders</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search order, customer or product" className="dashboard-input pl-10" /></label>
        <label className="flex items-center gap-2 text-sm text-text-secondary"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value)} className="dashboard-input min-h-11 min-w-36"><option value="all">All orders</option><option value="paid">Paid</option><option value="pending">Pending</option><option value="pending_whatsapp">WhatsApp</option><option value="cancelled">Cancelled</option></select></label>
      </div>
      {filteredOrders.length === 0 ? <p className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-text-secondary">No orders match those filters.</p> : <>
        <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface shadow-[var(--shadow-card)] md:block">
          <table className="dashboard-table w-full min-w-[760px] text-sm"><thead><tr className="border-b border-border"><th className="px-4 py-3 text-left font-semibold">Order</th><th className="px-4 py-3 text-left font-semibold">Customer</th><th className="px-4 py-3 text-left font-semibold">Items</th><th className="px-4 py-3 text-right font-semibold">Total</th><th className="px-4 py-3 text-left font-semibold">Payment</th><th className="px-4 py-3 text-left font-semibold">Payout</th></tr></thead>
            <tbody>{filteredOrders.map((order) => <tr key={order.id}><td className="px-4 py-3 font-semibold text-ink">#{order.id}<span className="mt-1 block text-xs font-normal text-text-muted">{new Date(order.created_at).toLocaleDateString()}</span></td><td className="px-4 py-3 text-text-secondary">{order.customer_name}</td><td className="max-w-xs px-4 py-3 text-text-secondary">{order.line_items.map((item: any) => `${item.product_name} ×${item.quantity}`).join(', ')}</td><td className="dashboard-number px-4 py-3 text-right font-semibold text-ink">₦{Number(order.total).toLocaleString('en-NG')}</td><td className="px-4 py-3"><PaymentBadge status={order.status} /></td><td className="px-4 py-3">{order.status === 'paid' ? <><PayoutBadge status={order.payout_status} />{order.payout_status === 'pending' && <span className="mt-1 block text-xs text-text-muted">Usually within 1 business day</span>}</> : <span className="text-xs text-text-muted">Not applicable</span>}</td></tr>)}</tbody>
          </table>
        </div>
        <ul className="space-y-3 md:hidden">{filteredOrders.map((order) => <li key={order.id} className="rounded-xl border border-border bg-surface p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-ink">Order #{order.id}</p><p className="mt-1 text-xs text-text-muted">{new Date(order.created_at).toLocaleString()}</p></div><p className="font-mono text-base font-semibold text-ink tabular-nums">₦{Number(order.total).toLocaleString('en-NG')}</p></div>
          <p className="mt-3 text-sm font-medium text-ink">{order.customer_name}</p><p className="mt-1 text-sm leading-5 text-text-secondary">{order.line_items.map((item: any) => `${item.product_name} ×${item.quantity}`).join(', ')}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2"><PaymentBadge status={order.status} />{order.status === 'paid' && <PayoutBadge status={order.payout_status} />}</div>
        </li>)}</ul>
      </>}
    </>}
  </div></main>
}
