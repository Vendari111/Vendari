'use client'

import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, ImageOff, Package, Search, Store } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getBusiness, getInventory, setAllInventoryStorefrontVisibility, setInventoryItemStorefrontVisibility } from '@/app/actions/business'
import { toast } from 'sonner'
import { PageSkeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/dashboard/PageHeader'

export default function StorefrontProductsPage() {
  const [business, setBusiness] = useState<any>(null)
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    async function load() {
      const current = await getBusiness()
      if (!current) {
        setLoading(false)
        return
      }
      setBusiness(current)
      const result = await getInventory(current.id)
      if (result.success) setItems(result.data)
      else setItems([])
      if (!result.success) toast.error('Failed to load inventory')
      setLoading(false)
    }
    load()
  }, [])

  const pricedItems = useMemo(() => items.filter((item) => Number(item.selling_price || 0) > 0), [items])
  const visibleCount = items.filter((item) => item.is_visible_on_storefront).length
  const missingPhotoCount = items.filter((item) => !item.image).length
  const allVisible = items.length > 0 && visibleCount === items.length
  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return items.filter((item) => !normalized || item.product_name.toLowerCase().includes(normalized) || (item.category || '').toLowerCase().includes(normalized))
  }, [items, query])

  const setAllVisible = async (visible: boolean) => {
    if (!business) return
    setSaving(true)
    const result = await setAllInventoryStorefrontVisibility(business.id, visible)
    if (result.success) {
      setItems((current) => current.map((item) => ({ ...item, is_visible_on_storefront: visible })))
      toast.success(`${result.data.updated} products updated`)
    } else {
      toast.error(result.error)
    }
    setSaving(false)
  }

  const toggleItem = async (item: any) => {
    if (!business) return
    const visible = !item.is_visible_on_storefront
    setItems((current) => current.map((currentItem) => currentItem.id === item.id ? { ...currentItem, is_visible_on_storefront: visible } : currentItem))
    const result = await setInventoryItemStorefrontVisibility(business.id, item.id, visible)
    if (!result.success) {
      setItems((current) => current.map((currentItem) => currentItem.id === item.id ? { ...currentItem, is_visible_on_storefront: !visible } : currentItem))
      toast.error(result.error)
    }
  }

  if (loading) return <PageSkeleton rows={6} />
  if (!business) return <div className="dashboard-page"><div className="mx-auto max-w-6xl text-sm text-text-secondary">Set up a business to manage storefront products.</div></div>

  return (
    <div className="dashboard-page">
      <main className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <PageHeader eyebrow="Storefront · catalog" title="Products" description="Choose which inventory items customers can browse in your shop." />
          <div className="mb-6 flex shrink-0 gap-2">
            <Button variant="outline" className="min-h-11" onClick={() => setAllVisible(true)} disabled={saving || allVisible}>Show all</Button>
            <Button variant="outline" className="min-h-11" onClick={() => setAllVisible(false)} disabled={saving || visibleCount === 0}>Hide all</Button>
          </div>
        </div>

        {missingPhotoCount > 0 && (
          <div className="flex items-start gap-3 rounded-xl border border-blue/20 bg-blue/5 p-4 text-sm text-text-secondary">
            <ImageOff className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
            <span>{missingPhotoCount} {missingPhotoCount === 1 ? 'product has' : 'products have'} no photo. Add clear product imagery from Inventory to improve the storefront catalog.</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="dashboard-panel"><CardContent className="flex items-center gap-3 p-4"><Package className="h-5 w-5 text-blue" /><div><p className="font-mono text-2xl font-semibold text-ink tabular-nums">{items.length}</p><p className="text-xs text-text-muted">Inventory items</p></div></CardContent></Card>
          <Card className="dashboard-panel"><CardContent className="flex items-center gap-3 p-4"><Store className="h-5 w-5 text-positive" /><div><p className="font-mono text-2xl font-semibold text-ink tabular-nums">{visibleCount}</p><p className="text-xs text-text-muted">Visible on storefront</p></div></CardContent></Card>
          <Card className="dashboard-panel"><CardContent className="flex items-center gap-3 p-4"><AlertCircle className="h-5 w-5 text-warning" /><div><p className="font-mono text-2xl font-semibold text-ink tabular-nums">{items.length - pricedItems.length}</p><p className="text-xs text-text-muted">Missing a selling price</p></div></CardContent></Card>
        </div>

        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle className="text-ink">Your catalog</CardTitle><p className="mt-1 text-xs text-text-muted">{visibleCount} of {items.length} products visible to customers</p></div><label className="relative w-full sm:max-w-xs"><span className="sr-only">Search products</span><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products" className="dashboard-input pl-10" /></label></CardHeader>
          <CardContent className="space-y-3">
            {items.length === 0 ? <div className="py-8 text-center"><p className="text-sm text-text-secondary">Add products in Inventory to build your storefront catalog.</p><a className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-blue hover:underline" href="/dashboard/inventory">Open inventory</a></div> : filteredItems.length === 0 ? <p className="py-8 text-center text-sm text-text-secondary">No products match that search.</p> : filteredItems.map((item) => {
              const hasPrice = Number(item.selling_price || 0) > 0
              return (
                <div key={item.id} className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 transition-colors hover:border-blue/25 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    {item.image ? <img src={item.image} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-bg text-text-muted"><ImageOff className="h-5 w-5" /></div>}
                    <div className="min-w-0"><p className="truncate font-semibold text-ink">{item.product_name}</p><p className="font-mono text-sm text-text-secondary tabular-nums">{hasPrice ? `₦${Number(item.selling_price).toLocaleString()}` : 'No price set'}</p>{!hasPrice && <p className="text-xs text-warning">Cannot appear until a selling price is set.</p>}</div>
                  </div>
                  <label className="flex shrink-0 items-center gap-3 text-sm text-text-secondary"><span>{item.is_visible_on_storefront ? 'Shown' : 'Hidden'}</span><input type="checkbox" checked={Boolean(item.is_visible_on_storefront)} onChange={() => toggleItem(item)} className="h-5 w-5 accent-blue" aria-label={`Show ${item.product_name} on storefront`} /></label>
                </div>
              )
            })}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
