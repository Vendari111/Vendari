'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  CreditCard,
  FileText,
  Package,
  Plus,
  Receipt,
  Search,
  ShoppingBag,
  ShoppingCart,
  X,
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
import { toast } from 'sonner'
import { addSale, generateSaleReceipt, getBusiness, getCustomers, getInventory, getSales, updateSaleStatus } from '@/app/actions/business'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoadingButton } from '@/components/ui/loading-button'
import { Skeleton } from '@/components/ui/skeleton'
import { VoiceInputButton } from '@/components/voice-input-button'
import { QuickSaleGrid } from '@/components/quick-sale-grid'

type SaleStatus = 'pending' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled'
type PaymentMethod = 'cash' | 'card' | 'transfer' | 'cheque'
type Business = {
  id: string
  name?: string
  business_name?: string
  has_complete_profile?: boolean
}
type InventoryItem = {
  id: string | number
  product_name: string
  category?: string
  quantity_in_stock: number
  reorder_level: number
  selling_price?: number | string | null
  image?: string | null
}
type Customer = { id: string | number; name: string; phone?: string }
type Sale = {
  id: string | number
  product_name: string
  item?: string | number | null
  customer?: string | number | null
  customer_name?: string | null
  quantity: number
  unit_price: number | string
  total: number | string
  payment_method: string
  status: SaleStatus
  sold_at: string
  storefront_order_id?: number | null
  storefront_order?: { id: number; payout_status?: 'pending' | 'settled' | 'failed' } | null
  payout_status?: 'pending' | 'settled' | 'failed' | null
}
type CartLine = { item: InventoryItem; quantity: number }
type DatePreset = '7d' | '30d' | '90d' | 'custom'

const statuses: SaleStatus[] = ['pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled']
const methods: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'cheque', label: 'Cheque' },
]
const statusStyles: Record<SaleStatus, string> = {
  pending: 'bg-warning/10 text-warning',
  confirmed: 'bg-blue/10 text-blue',
  packed: 'bg-blue/10 text-blue',
  shipped: 'bg-blue/10 text-blue',
  delivered: 'bg-positive/10 text-positive',
  cancelled: 'bg-negative/10 text-negative',
}
const money = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })
const compactMoney = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', notation: 'compact', maximumFractionDigits: 1 })

function localIsoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function dateOffset(date: Date, offset: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + offset)
  return next
}

function todayDate() {
  return localIsoDate(new Date())
}

function errorMessage(result: object, fallback: string) {
  return 'error' in result && typeof result.error === 'string' ? result.error : fallback
}

function SaleStatusBadge({ status }: { status?: SaleStatus }) {
  const value = status || 'pending'
  return <span className={`inline-flex min-h-6 items-center rounded-full px-2.5 text-[11px] font-semibold capitalize ${statusStyles[value]}`}>{value}</span>
}

function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-2xl border border-border/90 bg-surface shadow-[var(--shadow-card)] ${className}`}>{children}</section>
}

function getDatePreset(preset: DatePreset) {
  const end = todayDate()
  const days = preset === '7d' ? 7 : preset === '90d' ? 90 : 30
  return { start: localIsoDate(dateOffset(new Date(), -(days - 1))), end }
}

function Stat({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'blue',
}: {
  label: string
  value: string
  detail: string
  icon: typeof ShoppingCart
  tone?: 'blue' | 'amber' | 'green'
}) {
  const toneClasses = {
    blue: 'bg-blue/10 text-blue',
    amber: 'bg-warning/10 text-warning',
    green: 'bg-positive/10 text-positive',
  }
  return (
    <article className="min-w-0 rounded-2xl border border-border/90 bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-text-secondary sm:text-sm">{label}</p>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${toneClasses[tone]}`}><Icon className="h-[18px] w-[18px]" /></span>
      </div>
      <p className="mt-4 truncate font-mono text-[clamp(1.1rem,2vw,1.65rem)] font-semibold tracking-tight text-ink tabular-nums" title={value}>{value}</p>
      <p className="mt-1.5 truncate text-[11px] text-text-muted">{detail}</p>
    </article>
  )
}

function TransactionDetails({
  sale,
  customerName,
  onClose,
  onReceipt,
  receiptLoading,
}: {
  sale: Sale | null
  customerName: string
  onClose: () => void
  onReceipt: (sale: Sale) => void
  receiptLoading: boolean
}) {
  return (
    <Dialog open={Boolean(sale)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl border-border bg-surface p-5 sm:max-w-lg sm:p-6">
        {sale && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue/10 text-blue"><Receipt className="h-5 w-5" /></span>
                <div className="min-w-0">
                  <DialogTitle className="font-display text-lg text-ink">Sale #{sale.id}</DialogTitle>
                  <DialogDescription className="mt-1 text-xs text-text-muted">{new Date(sale.sold_at).toLocaleString('en-NG')}</DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="mt-5 rounded-xl border border-border bg-bg p-4">
              <p className="text-sm font-semibold text-ink">{sale.product_name}</p>
              <div className="mt-3 flex justify-between gap-3 text-sm text-text-secondary"><span>{sale.quantity} × {money.format(Number(sale.unit_price || 0))}</span><span className="font-mono font-semibold text-ink">{money.format(Number(sale.total || 0))}</span></div>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4">
              <div><dt className="text-xs text-text-muted">Customer</dt><dd className="mt-1 truncate text-sm font-medium text-ink">{customerName || 'Walk-in customer'}</dd></div>
              <div><dt className="text-xs text-text-muted">Status</dt><dd className="mt-1"><SaleStatusBadge status={sale.status} /></dd></div>
              <div><dt className="text-xs text-text-muted">Payment method</dt><dd className="mt-1 text-sm font-medium capitalize text-ink">{sale.payment_method}</dd></div>
              <div><dt className="text-xs text-text-muted">Transaction</dt><dd className="mt-1 font-mono text-sm text-ink">#{sale.id}</dd></div>
            </dl>
            <div className="mt-6 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-text-secondary">Total</span><span className="font-mono text-xl font-semibold text-ink">{money.format(Number(sale.total || 0))}</span></div>
              <LoadingButton type="button" onClick={() => onReceipt(sale)} loading={receiptLoading} className="dashboard-primary mt-5 w-full"><Receipt className="mr-2 h-4 w-4" />Generate receipt</LoadingButton>
              <p className="mt-2 text-center text-[11px] leading-5 text-text-muted">Receipt creation uses your saved business details.</p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function PosWorkspace({
  open,
  onOpenChange,
  businessId,
  inventory,
  customers,
  onCheckout,
  checkoutBusy,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  businessId: string
  inventory: InventoryItem[]
  customers: Customer[]
  onCheckout: (lines: CartLine[], customerId: string, method: PaymentMethod, status: SaleStatus) => Promise<string[]>
  checkoutBusy: boolean
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All products')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [customerId, setCustomerId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [status, setStatus] = useState<SaleStatus>('pending')
  const [showCart, setShowCart] = useState(false)
  const [stockError, setStockError] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setCategory('All products')
    setCart({})
    setCustomerId('')
    setPaymentMethod('cash')
    setStatus('pending')
    setShowCart(false)
    setStockError('')
    window.setTimeout(() => searchRef.current?.focus(), 80)
  }, [open])

  const categories = useMemo(() => ['All products', ...new Set(inventory.map((item) => item.category?.trim()).filter((value): value is string => Boolean(value)))], [inventory])
  const filteredInventory = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return inventory.filter((item) => {
      const matchesQuery = !normalized || item.product_name.toLowerCase().includes(normalized) || (item.category || '').toLowerCase().includes(normalized)
      const matchesCategory = category === 'All products' || item.category === category
      return matchesQuery && matchesCategory
    })
  }, [inventory, query, category])
  const cartLines = useMemo(
    () => Object.entries(cart).flatMap(([id, quantity]) => {
      const item = inventory.find((candidate) => String(candidate.id) === id)
      return item ? [{ item, quantity }] : []
    }),
    [cart, inventory],
  )
  const itemCount = cartLines.reduce((sum, line) => sum + line.quantity, 0)
  const total = cartLines.reduce((sum, line) => sum + Number(line.item.selling_price || 0) * line.quantity, 0)

  const setLineQuantity = (item: InventoryItem, quantity: number) => {
    setStockError('')
    if (quantity <= 0) {
      setCart((current) => {
        const next = { ...current }
        delete next[String(item.id)]
        return next
      })
      return
    }
    if (quantity > item.quantity_in_stock) {
      setStockError(`${item.product_name} has only ${item.quantity_in_stock} in stock.`)
      return
    }
    setCart((current) => ({ ...current, [String(item.id)]: quantity }))
  }

  const handleVoiceExtracted = (voiceData: { item_id?: number | string; product_name?: string; quantity?: number }) => {
    const item = inventory.find((candidate) => String(candidate.id) === String(voiceData.item_id))
    if (item && Number(voiceData.quantity) > 0) {
      setLineQuantity(item, (cart[String(item.id)] || 0) + Number(voiceData.quantity))
      setQuery(item.product_name)
      return
    }
    if (voiceData.product_name) setQuery(voiceData.product_name)
  }

  const checkout = async () => {
    const recorded = await onCheckout(cartLines, customerId, paymentMethod, status)
    if (recorded.length) {
      setCart((current) => {
        const remaining = { ...current }
        recorded.forEach((id) => delete remaining[id])
        return remaining
      })
    }
  }

  const cartContent = (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
        <div>
          <h3 className="font-display text-base font-semibold text-ink">Current sale</h3>
          <p className="mt-0.5 text-xs text-text-muted">{itemCount} item{itemCount === 1 ? '' : 's'} in cart</p>
        </div>
        {cartLines.length > 0 && <button type="button" disabled={checkoutBusy} onClick={() => setCart({})} className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-text-muted hover:text-negative disabled:opacity-50"><X className="h-3.5 w-3.5" />Clear</button>}
      </div>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:px-5">
        {cartLines.length ? cartLines.map(({ item, quantity }) => (
          <div key={item.id} className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue/8 text-blue"><Package className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{item.product_name}</p>
              <p className="mt-0.5 truncate text-[11px] text-text-muted">{money.format(Number(item.selling_price || 0))} each</p>
              <div className="mt-2 inline-flex items-center rounded-lg border border-border">
                <button type="button" aria-label={`Decrease ${item.product_name} quantity`} disabled={checkoutBusy} onClick={() => setLineQuantity(item, quantity - 1)} className="flex h-8 w-8 items-center justify-center text-text-secondary hover:bg-bg disabled:opacity-50">−</button>
                <span className="w-8 text-center font-mono text-xs font-semibold text-ink">{quantity}</span>
                <button type="button" aria-label={`Increase ${item.product_name} quantity`} onClick={() => setLineQuantity(item, quantity + 1)} disabled={checkoutBusy || quantity >= item.quantity_in_stock} className="flex h-8 w-8 items-center justify-center text-text-secondary hover:bg-bg disabled:opacity-40">+</button>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="font-mono text-xs font-semibold text-ink">{money.format(Number(item.selling_price || 0) * quantity)}</span>
              <button type="button" aria-label={`Remove ${item.product_name} from cart`} disabled={checkoutBusy} onClick={() => setLineQuantity(item, 0)} className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative/5 hover:text-negative disabled:opacity-50"><X className="h-4 w-4" /></button>
            </div>
          </div>
        )) : (
          <div className="flex min-h-36 flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 text-center">
            <ShoppingCart className="h-6 w-6 text-text-muted" />
            <p className="mt-2 text-sm font-medium text-ink">Your cart is empty</p>
            <p className="mt-1 text-xs text-text-muted">Choose a product to start this sale.</p>
          </div>
        )}
        {stockError && <p role="alert" className="rounded-lg border border-warning/20 bg-warning/5 px-3 py-2 text-xs text-warning">{stockError}</p>}
      </div>
      <div className="space-y-3 border-t border-border bg-bg/70 p-4 sm:p-5">
        <div>
          <Label htmlFor="pos-customer" className="text-xs font-semibold text-text-secondary">Customer</Label>
          <select id="pos-customer" disabled={checkoutBusy} value={customerId} onChange={(event) => setCustomerId(event.target.value)} className="dashboard-input mt-1 w-full px-3 text-sm">
            <option value="">Walk-in customer</option>
            {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="pos-payment-method" className="text-xs font-semibold text-text-secondary">Payment method</Label>
            <select id="pos-payment-method" disabled={checkoutBusy} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)} className="dashboard-input mt-1 w-full px-3 text-sm">
              {methods.map((method) => <option key={method.value} value={method.value}>{method.label}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="pos-sale-status" className="text-xs font-semibold text-text-secondary">Order status</Label>
            <select id="pos-sale-status" disabled={checkoutBusy} value={status} onChange={(event) => setStatus(event.target.value as SaleStatus)} className="dashboard-input mt-1 w-full px-3 text-sm">
              {statuses.filter((value) => value !== 'cancelled').map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
            </select>
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-border pt-3">
          <span className="text-sm font-medium text-text-secondary">Total</span>
          <span className="font-mono text-xl font-semibold text-ink tabular-nums">{money.format(total)}</span>
        </div>
        <LoadingButton
          type="button"
          disabled={!cartLines.length || checkoutBusy}
          loading={checkoutBusy}
          onClick={checkout}
          className="dashboard-primary w-full"
        >
          <Check className="mr-2 h-4 w-4" />Record sale · {money.format(total)}
        </LoadingButton>
        <p className="text-center text-[10px] leading-4 text-text-muted">Records the sale and updates stock. Card payments are not processed here.</p>
      </div>
    </>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 bg-bg p-0 sm:h-[94dvh] sm:max-h-[900px] sm:max-w-5xl sm:rounded-2xl sm:border">
        <DialogHeader className="shrink-0 border-b border-border bg-surface px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue/10 text-blue"><ShoppingCart className="h-5 w-5" /></span>
              <div className="min-w-0"><DialogTitle className="font-display text-lg text-ink">New sale</DialogTitle><DialogDescription className="mt-0.5 text-xs text-text-muted">Choose products, confirm the details, then record the sale.</DialogDescription></div>
            </div>
            <div className="flex items-center gap-2">
              <VoiceInputButton context="sale" businessId={businessId} onExtracted={handleVoiceExtracted} className="hidden text-xs sm:inline-flex" />
              <button type="button" aria-label="Close new sale" onClick={() => onOpenChange(false)} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary hover:bg-bg"><X className="h-4 w-4" /></button>
            </div>
          </div>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex min-h-0 min-w-0 flex-col">
            <div className="space-y-3 border-b border-border bg-surface px-4 py-3 sm:px-5">
              <div className="flex gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                  <Input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a product by name…" aria-label="Search products" className="dashboard-input pl-10" />
                </div>
                <VoiceInputButton context="sale" businessId={businessId} onExtracted={handleVoiceExtracted} className="min-h-11 px-3 text-xs sm:hidden" />
              </div>
              <div className="flex gap-2 overflow-x-auto pb-0.5" aria-label="Product categories">
                {categories.map((value) => <button key={value} type="button" onClick={() => setCategory(value)} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors ${category === value ? 'border-blue bg-blue text-white' : 'border-border bg-surface text-text-secondary hover:border-blue/30 hover:text-blue'}`}>{value}</button>)}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-24 sm:p-5 md:pb-5">
              {filteredInventory.length ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
                  {filteredInventory.map((item) => {
                    const quantity = cart[String(item.id)] || 0
                    const price = Number(item.selling_price || 0)
                    const unavailable = item.quantity_in_stock <= 0 || price <= 0
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={unavailable || checkoutBusy}
                        onClick={() => setLineQuantity(item, quantity + 1)}
                        className={`relative flex min-h-[138px] min-w-0 flex-col items-start rounded-xl border p-3 text-left transition-colors sm:min-h-[156px] sm:p-3.5 ${quantity ? 'border-blue bg-blue/[0.055] ring-1 ring-blue/20' : 'border-border bg-surface hover:border-blue/30 hover:bg-blue/[0.02]'} disabled:cursor-not-allowed disabled:opacity-50`}
                      >
                        {quantity > 0 && <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-blue px-1.5 font-mono text-[11px] font-semibold text-white">{quantity}</span>}
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-bg text-blue"><Package className="h-4 w-4" /></span>
                        <span className="mt-3 line-clamp-2 min-h-9 w-full pr-5 text-xs font-semibold leading-4 text-ink sm:text-sm">{item.product_name}</span>
                        <span className="mt-auto pt-2 font-mono text-sm font-semibold text-ink">{price > 0 ? money.format(price) : 'Price not set'}</span>
                        <span className={`mt-1 text-[10px] ${item.quantity_in_stock <= item.reorder_level ? 'text-warning' : 'text-text-muted'}`}>{item.quantity_in_stock} in stock</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="flex min-h-[220px] flex-col items-center justify-center px-6 text-center">
                  <Package className="h-8 w-8 text-text-muted" />
                  <p className="mt-3 text-sm font-semibold text-ink">{query ? 'No matching products' : 'No products available'}</p>
                  <p className="mt-1 max-w-xs text-xs leading-5 text-text-muted">{query ? 'Try another product name or choose a different category.' : 'Add inventory with a selling price before recording a sale.'}</p>
                </div>
              )}
            </div>
          </div>
          <aside className="hidden min-h-0 flex-col border-l border-border bg-surface md:flex">{cartContent}</aside>
        </div>
        {showCart && (
          <div className="absolute inset-0 z-20 flex flex-col bg-surface md:hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <button type="button" onClick={() => setShowCart(false)} className="flex min-h-10 items-center gap-2 text-sm font-semibold text-text-secondary"><ArrowRight className="h-4 w-4 rotate-180" />Products</button>
              <button type="button" onClick={() => setShowCart(false)} aria-label="Close cart" className="flex h-10 w-10 items-center justify-center rounded-lg border border-border"><X className="h-4 w-4" /></button>
            </div>
            {cartContent}
          </div>
        )}
        {!showCart && (
          <div className="absolute inset-x-0 bottom-0 z-10 border-t border-border bg-surface/95 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur md:hidden">
            <button type="button" onClick={() => setShowCart(true)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-ink px-4 text-white">
              <span className="flex min-w-0 items-center gap-2 text-sm font-semibold"><ShoppingCart className="h-4 w-4 shrink-0" /><span className="truncate">Review cart · {itemCount} item{itemCount === 1 ? '' : 's'}</span></span>
              <span className="shrink-0 font-mono text-sm font-semibold">{money.format(total)}</span>
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

export default function SalesPage() {
  const router = useRouter()
  const [business, setBusiness] = useState<Business | null>(null)
  const [sales, setSales] = useState<Sale[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [posOpen, setPosOpen] = useState(false)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SaleStatus>('all')
  const [range, setRange] = useState<DatePreset>('30d')
  const [customStart, setCustomStart] = useState(() => getDatePreset('30d').start)
  const [customEnd, setCustomEnd] = useState(todayDate())
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)
  const [receiptLoadingId, setReceiptLoadingId] = useState<string | null>(null)
  const [receiptError, setReceiptError] = useState('')
  const [statusSavingId, setStatusSavingId] = useState<string | null>(null)
  const requestId = useRef(0)

  const dates = useMemo(() => {
    if (range === 'custom') return { start: customStart, end: customEnd, valid: Boolean(customStart && customEnd && customStart <= customEnd) }
    return { ...getDatePreset(range), valid: true }
  }, [range, customStart, customEnd])

  const loadData = useCallback(async () => {
    const currentRequest = ++requestId.current
    setLoading(true)
    setLoadError('')
    try {
      let currentBusiness = business
      if (!currentBusiness) {
        currentBusiness = await getBusiness() as Business | null
        if (!currentBusiness) {
          setLoadError('Your business profile could not be loaded.')
          setLoading(false)
          return
        }
        if (requestId.current !== currentRequest) return
        setBusiness(currentBusiness)
      }
      const [salesResult, inventoryResult, customersResult] = await Promise.all([
        getSales(currentBusiness.id, dates.start, dates.end),
        getInventory(currentBusiness.id),
        getCustomers(currentBusiness.id),
      ])
      if (requestId.current !== currentRequest) return
      if (!salesResult.success) setLoadError(`Sales could not be loaded: ${errorMessage(salesResult, 'Please try again.')}`)
      if (!inventoryResult.success) setLoadError((current) => [current, `Inventory could not be loaded: ${errorMessage(inventoryResult, 'Please try again.')}`].filter(Boolean).join(' '))
      if (!customersResult.success) setLoadError((current) => [current, `Customers could not be loaded: ${errorMessage(customersResult, 'Please try again.')}`].filter(Boolean).join(' '))
      if (salesResult.success) setSales(salesResult.data as Sale[])
      if (inventoryResult.success) setInventory(inventoryResult.data as InventoryItem[])
      if (customersResult.success) setCustomers(customersResult.data as Customer[])
    } catch (error) {
      if (requestId.current === currentRequest) setLoadError(error instanceof Error ? error.message : 'Sales data could not be loaded.')
    } finally {
      if (requestId.current === currentRequest) setLoading(false)
    }
  }, [business, dates.start, dates.end])

  useEffect(() => {
    if (!dates.valid) return
    void loadData()
  }, [dates.valid, loadData])

  const filteredSales = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return sales.filter((sale) => {
      const matchesQuery = !query
        || sale.product_name.toLowerCase().includes(query)
        || String(sale.id).toLowerCase().includes(query)
        || (sale.customer_name || '').toLowerCase().includes(query)
      return matchesQuery && (statusFilter === 'all' || sale.status === statusFilter)
    }).sort((a, b) => new Date(b.sold_at).getTime() - new Date(a.sold_at).getTime())
  }, [sales, searchQuery, statusFilter])

  const totalSales = sales.reduce((sum, sale) => sum + Number(sale.total || 0), 0)
  const averageSale = sales.length ? totalSales / sales.length : 0
  const lowStockCount = inventory.filter((item) => item.quantity_in_stock > 0 && item.quantity_in_stock <= item.reorder_level).length
  const outOfStockCount = inventory.filter((item) => item.quantity_in_stock <= 0).length
  const dailySales = useMemo(() => {
    const grouped = new Map<string, number>()
    for (const sale of sales) {
      const day = sale.sold_at.slice(0, 10)
      grouped.set(day, (grouped.get(day) || 0) + Number(sale.total || 0))
    }
    const duration = Math.max(1, Math.floor((new Date(`${dates.end}T00:00:00`).getTime() - new Date(`${dates.start}T00:00:00`).getTime()) / 86_400_000) + 1)
    const bucketDays = duration > 30 ? 7 : 1
    return Array.from({ length: Math.ceil(duration / bucketDays) }, (_, index) => {
      const bucketStart = localIsoDate(dateOffset(new Date(`${dates.start}T00:00:00`), index * bucketDays))
      const bucketLength = Math.min(bucketDays, duration - index * bucketDays)
      let amount = 0
      for (let offset = 0; offset < bucketLength; offset += 1) {
        const date = localIsoDate(dateOffset(new Date(`${bucketStart}T00:00:00`), offset))
        amount += grouped.get(date) || 0
      }
      return { date: new Date(`${bucketStart}T00:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }), amount }
    })
  }, [sales, dates.start, dates.end])
  const statusCounts = useMemo(() => sales.reduce<Record<string, number>>((counts, sale) => {
    counts[sale.status || 'pending'] = (counts[sale.status || 'pending'] || 0) + 1
    return counts
  }, {}), [sales])

  const handleCheckout = async (lines: CartLine[], customerId: string, paymentMethod: PaymentMethod, status: SaleStatus): Promise<string[]> => {
    if (!business || checkoutBusy || !lines.length) return []
    setCheckoutBusy(true)
    const completed: string[] = []
    for (const line of lines) {
      let result
      try {
        result = await addSale(business.id, {
          item: Number(line.item.id),
          quantity: line.quantity,
          payment_method: paymentMethod,
          status,
          ...(customerId ? { customer: Number(customerId) } : {}),
        })
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'The sale could not be recorded.'
        toast.error(`${completed.length ? `${completed.length} item${completed.length === 1 ? '' : 's'} recorded. ` : ''}Could not confirm ${line.item.product_name}: ${detail} Check Transactions before retrying.`, { duration: 7000 })
        setCheckoutBusy(false)
        await loadData()
        return completed.map((itemId) => itemId)
      }
      if (!result.success) {
        const detail = errorMessage(result, 'The sale could not be recorded.')
        const message = completed.length
          ? `${completed.length} item${completed.length === 1 ? '' : 's'} recorded. Could not confirm ${line.item.product_name}: ${detail} Check Transactions before retrying.`
          : `Could not confirm ${line.item.product_name}: ${detail} Check Transactions before retrying.`
        toast.error(message, { duration: 7000 })
        setCheckoutBusy(false)
        await loadData()
        return completed.map((itemId) => itemId)
      }
      completed.push(String(line.item.id))
    }
    toast.success(`${completed.length} item${completed.length === 1 ? '' : 's'} recorded and stock updated.`)
    setCheckoutBusy(false)
    setPosOpen(false)
    await loadData()
    return completed
  }

  const handleStatusChange = async (sale: Sale, nextStatus: SaleStatus) => {
    if (!business || sale.status === nextStatus || statusSavingId) return
    setStatusSavingId(String(sale.id))
    const result = await updateSaleStatus(business.id, String(sale.id), nextStatus)
    if (result.success) {
      setSales((current) => current.map((item) => String(item.id) === String(sale.id) ? { ...item, status: nextStatus } : item))
      setSelectedSale((current) => current && String(current.id) === String(sale.id) ? { ...current, status: nextStatus } : current)
      toast.success('Sale status updated')
    } else {
      toast.error(errorMessage(result, 'Could not update sale status.'))
    }
    setStatusSavingId(null)
  }

  const handleReceipt = async (sale: Sale) => {
    if (!business) return
    setReceiptError('')
    if (!business.has_complete_profile) {
      setReceiptError('Add your business address and phone number in Settings before creating a receipt.')
      return
    }
    setReceiptLoadingId(String(sale.id))
    try {
      const result = await generateSaleReceipt(business.id, String(sale.id))
      if (!result.success) {
        const message = errorMessage(result, 'The receipt could not be generated.')
        setReceiptError(message)
        toast.error(message)
        return
      }
      const receipt = result.data as { id: number }
      router.push(`/dashboard/receipts/${receipt.id}?data=${encodeURIComponent(JSON.stringify(result.data))}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The receipt could not be generated.'
      setReceiptError(message)
      toast.error(message)
    } finally {
      setReceiptLoadingId(null)
    }
  }

  const customerName = (sale: Sale) => sale.customer_name || customers.find((customer) => String(customer.id) === String(sale.customer))?.name || ''

  if (loading && !business) {
    return <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 md:px-8"><Skeleton className="h-24 rounded-2xl" /><div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-32 rounded-2xl" />)}</div><Skeleton className="mt-5 h-80 rounded-2xl" /><Skeleton className="mt-5 h-72 rounded-2xl" /></main>
  }

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-7 md:px-8 md:pb-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue">Sales floor</p>
          <h1 className="mt-1 font-display text-[clamp(1.75rem,3.5vw,2.4rem)] font-semibold leading-tight tracking-[-0.035em] text-ink">Sales</h1>
          <p className="mt-1.5 max-w-xl text-sm leading-6 text-text-secondary">Record a sale, keep stock in sync, and see every transaction in one place.</p>
        </div>
        <Button onClick={() => setPosOpen(true)} className="dashboard-primary min-h-11 w-full shrink-0 sm:w-auto"><Plus className="mr-2 h-4 w-4" />New sale</Button>
      </header>

      {!dates.valid && <p role="alert" className="mt-4 rounded-xl border border-warning/25 bg-warning/5 px-4 py-3 text-sm text-warning">Choose a valid date range with the start date on or before the end date.</p>}
      {loadError && <div role="alert" className="mt-4 flex flex-col gap-3 rounded-xl border border-negative/20 bg-negative/5 p-4 sm:flex-row sm:items-center sm:justify-between"><p className="flex items-start gap-2 text-sm text-negative"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{loadError}</p><button type="button" onClick={() => void loadData()} className="inline-flex min-h-10 items-center gap-2 self-start text-sm font-semibold text-blue"><ArrowRight className="h-4 w-4" />Try again</button></div>}

      <section className="mt-6" aria-label="Sales overview">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold text-ink">Performance overview</h2>
          <div className="flex items-center gap-1.5 text-[11px] text-text-muted"><CalendarDays className="h-3.5 w-3.5 text-blue" />{dates.start === dates.end ? dates.end : `${dates.start} – ${dates.end}`}</div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Sales total" value={money.format(totalSales)} detail={`${sales.length} transactions in period`} icon={ShoppingBag} />
          <Stat label="Average sale" value={money.format(averageSale)} detail="Per recorded transaction" icon={CreditCard} />
          <Stat label="Low stock" value={String(lowStockCount)} detail="At or below reorder level" icon={Package} tone="amber" />
          <Stat label="Out of stock" value={String(outOfStockCount)} detail="Unavailable for sale" icon={AlertCircle} tone={outOfStockCount ? 'amber' : 'green'} />
        </div>
      </section>

      <section className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(260px,0.75fr)]" aria-label="Sales trend and order status">
        <Panel className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue/10 text-blue"><ShoppingBag className="h-4 w-4" /></span><h2 className="font-display text-base font-semibold text-ink">Sales performance</h2></div><p className="mt-1.5 text-xs text-text-muted">Recorded sales by day · selected period</p></div>
            <label className="relative">
              <span className="sr-only">Choose date range</span>
              <select value={range} onChange={(event) => setRange(event.target.value as DatePreset)} className="dashboard-input min-h-10 appearance-none pl-3 pr-8 text-xs font-semibold text-ink">
                <option value="7d">7 days</option><option value="30d">30 days</option><option value="90d">90 days</option><option value="custom">Custom</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
            </label>
          </div>
          {range === 'custom' && <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-sm"><label className="sr-only" htmlFor="sales-start-date">Start date</label><input id="sales-start-date" type="date" value={customStart} max={customEnd || todayDate()} onChange={(event) => setCustomStart(event.target.value)} className="dashboard-input min-w-0 px-2 text-xs" /><label className="sr-only" htmlFor="sales-end-date">End date</label><input id="sales-end-date" type="date" value={customEnd} min={customStart} max={todayDate()} onChange={(event) => setCustomEnd(event.target.value)} className="dashboard-input min-w-0 px-2 text-xs" /></div>}
          <div className="mt-4 flex items-baseline gap-2"><p className="font-mono text-xl font-semibold tracking-tight text-ink tabular-nums">{money.format(totalSales)}</p><span className="text-xs text-text-muted">gross sales</span></div>
          <div className="mt-2 h-[190px] w-full min-w-0 sm:h-[230px]">
            {sales.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={dailySales} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
              <defs><linearGradient id="sales-page-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4683EC" stopOpacity={0.2} /><stop offset="100%" stopColor="#4683EC" stopOpacity={0.015} /></linearGradient></defs>
              <CartesianGrid stroke="#E3E8F1" strokeDasharray="3 5" vertical={false} />
              <XAxis dataKey="date" axisLine={false} tickLine={false} minTickGap={16} tick={{ fill: '#8792A2', fontSize: 10 }} />
              <YAxis axisLine={false} tickLine={false} width={56} tick={{ fill: '#8792A2', fontSize: 10 }} tickFormatter={(value: number) => compactMoney.format(value)} />
              <Tooltip contentStyle={{ border: '1px solid #E3E8F1', borderRadius: 12, boxShadow: '0 8px 28px rgb(6 18 43 / 10%)', fontSize: 12 }} formatter={(value) => [money.format(Number(value || 0)), 'Sales']} />
              <Area type="monotone" dataKey="amount" stroke="#4683EC" strokeWidth={2.5} fill="url(#sales-page-fill)" activeDot={{ r: 4, strokeWidth: 0 }} />
            </AreaChart></ResponsiveContainer> : <div className="flex h-full flex-col items-center justify-center rounded-xl bg-bg text-center"><ShoppingBag className="h-6 w-6 text-text-muted" /><p className="mt-2 text-sm font-medium text-ink">No sales in this period</p><p className="mt-1 text-xs text-text-muted">Recorded sales will appear here.</p></div>}
          </div>
        </Panel>

        <Panel className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue/10 text-blue"><Clock3 className="h-4 w-4" /></span><h2 className="font-display text-base font-semibold text-ink">Order status</h2></div><span className="text-xs text-text-muted">{sales.length} total</span></div>
          <div className="mt-5 space-y-3">
            {statuses.filter((status) => statusCounts[status]).map((status) => (
              <button key={status} type="button" onClick={() => setStatusFilter(statusFilter === status ? 'all' : status)} className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-3 text-sm ${statusFilter === status ? 'border-blue/25 bg-blue/[0.05]' : 'border-border bg-surface hover:bg-bg'}`}>
                <span className="flex items-center gap-2.5"><span className={`h-2 w-2 rounded-full ${status === 'delivered' ? 'bg-positive' : status === 'cancelled' ? 'bg-negative' : status === 'pending' ? 'bg-warning' : 'bg-blue'}`} /><span className="capitalize text-text-secondary">{status}</span></span>
                <span className="font-mono text-xs font-semibold text-ink">{statusCounts[status]}</span>
              </button>
            ))}
            {!sales.length && <p className="rounded-xl border border-dashed border-border px-3 py-5 text-center text-xs text-text-muted">No status activity in this period.</p>}
          </div>
          {statusFilter !== 'all' && <button type="button" onClick={() => setStatusFilter('all')} className="mt-3 inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-blue">Clear status filter<X className="h-3.5 w-3.5" /></button>}
        </Panel>
      </section>

      {business && <QuickSaleGrid businessId={business.id} onSaleAdded={() => void loadData()} />}

      <Panel className="mt-4 overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
          <div><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue/10 text-blue"><Receipt className="h-4 w-4" /></span><h2 className="font-display text-base font-semibold text-ink">Transactions</h2></div><p className="mt-1.5 text-xs text-text-muted">Search, review details, update order progress, or create a receipt.</p></div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_160px] lg:w-[min(100%,470px)]">
            <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><Input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search product, customer or ID" aria-label="Search transactions" className="dashboard-input pl-10" /></div>
            <label className="relative"><span className="sr-only">Filter transaction status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | SaleStatus)} className="dashboard-input min-h-11 w-full appearance-none px-3 pr-8 text-sm"><option value="all">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select><ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" /></label>
          </div>
        </div>
        {loading ? <div className="space-y-3 p-4 sm:p-5">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-14 rounded-xl" />)}</div> : filteredSales.length ? (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[850px] text-sm">
                <thead><tr className="border-b border-border bg-bg/70 text-[11px] uppercase tracking-wide text-text-muted"><th className="px-5 py-3 text-left font-semibold">Transaction</th><th className="px-4 py-3 text-left font-semibold">Customer</th><th className="px-4 py-3 text-left font-semibold">Date</th><th className="px-4 py-3 text-right font-semibold">Total</th><th className="px-4 py-3 text-left font-semibold">Payment</th><th className="px-4 py-3 text-left font-semibold">Status</th><th className="px-5 py-3 text-right font-semibold">Details</th></tr></thead>
                <tbody className="divide-y divide-border/80">
                  {filteredSales.map((sale) => (
                    <tr key={sale.id} className="transition-colors hover:bg-blue/[0.025]">
                      <td className="px-5 py-3.5"><button type="button" onClick={() => setSelectedSale(sale)} className="flex min-h-10 items-center gap-3 text-left"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-bg text-blue"><ShoppingBag className="h-4 w-4" /></span><span><span className="block max-w-[230px] truncate font-semibold text-ink">{sale.product_name}</span><span className="mt-0.5 block text-[11px] text-text-muted">#{sale.id} · Qty {sale.quantity}</span></span></button></td>
                      <td className="px-4 py-3.5 text-xs text-text-secondary">{customerName(sale) || 'Walk-in'}</td>
                      <td className="px-4 py-3.5 text-xs text-text-secondary">{new Date(sale.sold_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-ink">{money.format(Number(sale.total || 0))}</td>
                      <td className="px-4 py-3.5 text-xs capitalize text-text-secondary">{sale.payment_method}</td>
                      <td className="px-4 py-3.5"><select aria-label={`Update status for sale ${sale.id}`} disabled={statusSavingId === String(sale.id)} value={sale.status || 'pending'} onChange={(event) => void handleStatusChange(sale, event.target.value as SaleStatus)} className={`min-h-9 rounded-full border-0 px-2.5 text-[11px] font-semibold capitalize focus:ring-2 focus:ring-blue ${statusStyles[sale.status || 'pending']}`}>{statuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></td>
                      <td className="px-5 py-3.5 text-right"><button type="button" onClick={() => setSelectedSale(sale)} aria-label={`View sale ${sale.id} details`} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-blue hover:bg-blue/5">View<ArrowRight className="h-3.5 w-3.5" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-border/80 md:hidden">
              {filteredSales.map((sale) => (
                <article key={sale.id} className="p-4">
                  <button type="button" onClick={() => setSelectedSale(sale)} className="flex min-h-11 w-full items-center gap-3 text-left">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue/10 text-blue"><ShoppingBag className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink">{sale.product_name}</span><span className="mt-0.5 block truncate text-[11px] text-text-muted">#{sale.id} · Qty {sale.quantity} · {customerName(sale) || 'Walk-in'}</span></span>
                    <span className="shrink-0 font-mono text-xs font-semibold text-ink">{money.format(Number(sale.total || 0))}</span>
                  </button>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pl-[52px]">
                    <span className="text-[11px] text-text-muted">{new Date(sale.sold_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })} · <span className="capitalize">{sale.payment_method}</span></span>
                    <select aria-label={`Update status for sale ${sale.id}`} disabled={statusSavingId === String(sale.id)} value={sale.status || 'pending'} onChange={(event) => void handleStatusChange(sale, event.target.value as SaleStatus)} className={`min-h-9 rounded-full border-0 px-2.5 text-[11px] font-semibold capitalize focus:ring-2 focus:ring-blue ${statusStyles[sale.status || 'pending']}`}>{statuses.map((status) => <option key={status} value={status}>{status}</option>)}</select>
                  </div>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="flex min-h-56 flex-col items-center justify-center px-5 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue/10 text-blue"><Receipt className="h-6 w-6" /></span>
            <p className="mt-3 font-display text-base font-semibold text-ink">{searchQuery || statusFilter !== 'all' ? 'No matching transactions' : 'No sales in this period'}</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-text-muted">{searchQuery || statusFilter !== 'all' ? 'Try a different search or status filter.' : 'Start a sale when you are ready. Every recorded item updates its stock.'}</p>
            {!searchQuery && statusFilter === 'all' && <Button onClick={() => setPosOpen(true)} className="dashboard-primary mt-4"><Plus className="mr-2 h-4 w-4" />Start a sale</Button>}
          </div>
        )}
      </Panel>

      <Dialog open={Boolean(receiptError)} onOpenChange={(open) => !open && setReceiptError('')}>
        <DialogContent className="rounded-2xl border-border bg-surface sm:max-w-md">
          <DialogHeader><DialogTitle className="font-display text-ink">Business details needed</DialogTitle></DialogHeader>
          <DialogDescription className="text-sm leading-6 text-text-secondary">{receiptError}</DialogDescription>
          <Button onClick={() => router.push('/dashboard/settings')} className="dashboard-primary w-full">Open business settings</Button>
        </DialogContent>
      </Dialog>

      <TransactionDetails sale={selectedSale} customerName={selectedSale ? customerName(selectedSale) : ''} onClose={() => setSelectedSale(null)} onReceipt={handleReceipt} receiptLoading={Boolean(selectedSale && receiptLoadingId === String(selectedSale.id))} />
      <PosWorkspace open={posOpen} onOpenChange={setPosOpen} businessId={business?.id || ''} inventory={inventory} customers={customers} onCheckout={handleCheckout} checkoutBusy={checkoutBusy} />
    </main>
  )
}
