'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import QRCode from 'qrcode'
import { AlertCircle, Download, ExternalLink, ImagePlus, Palette, QrCode, Scissors, ShoppingBag, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/dashboard/PageHeader'
import { getBusiness, getInventory, getServices, getStorefrontSettings, type ServiceRecord } from '@/app/actions/business'
import { getStorefrontUrl } from '@/lib/storefront'

type Product = {
  id: string
  product_name: string
  category?: string
  description: string
  image: string | null
  selling_price: number | string | null
  quantity_in_stock: number
  is_visible_on_storefront: boolean
}

type BusinessDetails = {
  id: string
  name?: string
  phone?: string
  business_phone?: string
  logo?: string | null
}

type StorefrontSettings = {
  slug?: string
  is_published?: boolean
  primary_color?: string
  accent_color?: string
}

type DesignStyle = 'midnight' | 'studio' | 'vivid'
type CardKind = 'product' | 'services'

const DESIGNS: Array<{ id: DesignStyle; name: string; description: string }> = [
  { id: 'midnight', name: 'After dark', description: 'Deep tones, luxe contrast' },
  { id: 'studio', name: 'Editorial', description: 'Warm paper, crisp type' },
  { id: 'vivid', name: 'Color story', description: 'Brand color, big energy' },
]

const MAX_SERVICES_PER_CARD = 6

function safeColor(value: string | undefined, fallback: string) {
  return value && /^#[\da-f]{6}$/i.test(value) ? value : fallback
}

function formatPrice(value: string | number | null) {
  return value === null || value === '' || value === undefined
    ? 'Contact for pricing'
    : `₦${Number(value).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function safeFilename(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vendari'
}

function StoreLogo({ logo, name, dark }: { logo?: string | null; name: string; dark: boolean }) {
  return (
    <div className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl ${dark ? 'bg-white' : 'bg-ink/5'}`}>
      {logo
        ? <img crossOrigin="anonymous" src={logo} alt="" className="h-full w-full object-cover" />
        : <span className="font-display text-xl font-bold" style={{ color: dark ? '#06122B' : '#4683EC' }}>{name.slice(0, 1).toUpperCase()}</span>}
    </div>
  )
}

function ShareCard({
  cardRef,
  kind,
  businessName,
  businessPhone,
  logo,
  product,
  services,
  storefrontUrl,
  qrCode,
  primaryColor,
  accentColor,
  design,
  tagline,
}: {
  cardRef: React.RefObject<HTMLElement | null>
  kind: CardKind
  businessName: string
  businessPhone: string
  logo?: string | null
  product: Product | null
  services: ServiceRecord[]
  storefrontUrl: string
  qrCode: string
  primaryColor: string
  accentColor: string
  design: DesignStyle
  tagline: string
}) {
  const dark = design === 'midnight'
  const vivid = design === 'vivid'
  const foreground = dark || vivid ? '#FFFFFF' : '#06122B'
  const secondaryText = dark || vivid ? 'rgba(255,255,255,.76)' : '#596579'
  const surface = dark ? '#0F1D3D' : vivid ? 'rgba(255,255,255,.94)' : '#FFFFFF'
  const textOnSurface = vivid ? '#06122B' : foreground
  const background = dark
    ? 'linear-gradient(150deg, #071326 0%, #10294B 56%, #071326 100%)'
    : vivid
      ? `linear-gradient(150deg, ${primaryColor} 0%, ${accentColor} 100%)`
      : 'linear-gradient(145deg, #FBF8F1 0%, #F0EDE5 100%)'
  const kickerColor = dark ? '#D9BB78' : vivid ? '#FFFFFF' : primaryColor
  const cardBorder = dark || vivid ? 'rgba(255,255,255,.2)' : 'rgba(6,18,43,.14)'

  return (
    <article
      ref={cardRef}
      data-share-card
      className={`relative mx-auto flex w-full max-w-[540px] flex-col overflow-hidden rounded-[28px] p-6 shadow-2xl sm:p-7 ${kind === 'product' ? 'aspect-[4/5]' : 'min-h-[760px]'}`}
      style={{ background, color: foreground }}
    >
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-20 blur-3xl" style={{ backgroundColor: accentColor }} aria-hidden="true" />
      {dark && <div className="pointer-events-none absolute -bottom-24 -left-28 h-72 w-72 rounded-full opacity-15 blur-3xl" style={{ backgroundColor: primaryColor }} aria-hidden="true" />}

      {kind === 'product' && product ? (
        <>
          <div className="relative flex items-center gap-3">
            <StoreLogo logo={logo} name={businessName} dark={dark || vivid} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{businessName}</p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.19em]" style={{ color: kickerColor }}>{product.category?.trim() || 'THE COLLECTION'}</p>
            </div>
            <span className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.17em]" style={{ color: secondaryText }}>01 / SHOP</span>
          </div>

          <div className="relative mt-5">
            <p className="text-[9px] font-bold uppercase tracking-[0.23em]" style={{ color: kickerColor }}>MADE TO BE YOUR NEW FAVORITE</p>
            <h2 className="mt-2 line-clamp-2 font-display text-[32px] font-bold leading-[0.98] tracking-[-0.035em] sm:text-[38px]">{product.product_name}</h2>
            {tagline && <p className="mt-2 line-clamp-1 text-xs font-medium" style={{ color: secondaryText }}>{tagline}</p>}
          </div>

          <div className="relative mt-4 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-[22px] p-3" style={{ backgroundColor: surface }}>
            <div className="pointer-events-none absolute inset-0 opacity-35" style={{ background: `radial-gradient(ellipse at 50% 45%, ${accentColor}70, transparent 68%)` }} aria-hidden="true" />
            <span className="pointer-events-none absolute -right-1 top-2 font-display text-[92px] font-black leading-none opacity-[0.06]" style={{ color: textOnSurface }} aria-hidden="true">V</span>
            {product.image
              ? <img crossOrigin="anonymous" src={product.image} alt={product.product_name} className="relative z-10 h-full w-full object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,.2)]" />
              : <div className="relative z-10 flex h-full w-full items-center justify-center"><ImagePlus className="h-16 w-16" style={{ color: primaryColor }} /></div>}
            {product.description && <p className="absolute bottom-3 left-3 right-3 z-20 line-clamp-2 rounded-xl px-3 py-2 text-[10px] leading-4 backdrop-blur" style={{ backgroundColor: dark ? 'rgba(7,19,38,.72)' : 'rgba(255,255,255,.78)', color: dark ? '#fff' : '#06122B' }}>{product.description}</p>}
          </div>

          <div className="relative mt-4 flex items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: kickerColor }}>AVAILABLE NOW</p>
              <p className="mt-1 truncate font-mono text-[26px] font-bold leading-none tracking-tight tabular-nums">{formatPrice(product.selling_price)}</p>
              {businessPhone && <p className="mt-2 truncate text-[10px] font-medium" style={{ color: secondaryText }}>{businessPhone}</p>}
            </div>
            <QrBlock qrCode={qrCode} label="SCAN TO SHOP" compact />
          </div>
        </>
      ) : (
        <>
          <div className="relative flex items-center gap-3">
            <StoreLogo logo={logo} name={businessName} dark={dark || vivid} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{businessName}</p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.19em]" style={{ color: kickerColor }}>SERVICE MENU · {services.length} RATES</p>
            </div>
            <span className="shrink-0 rounded-full border px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.12em]" style={{ borderColor: cardBorder, color: secondaryText }}>RATE CARD</span>
          </div>

          <div className="relative mt-6">
            <p className="text-[9px] font-bold uppercase tracking-[0.23em]" style={{ color: kickerColor }}>GOOD WORK. CLEAR PRICING.</p>
            <h2 className="mt-2 font-display text-[38px] font-bold leading-[0.95] tracking-[-0.04em] sm:text-[44px]">Services<br /><span style={{ color: kickerColor }}> &amp; rates.</span></h2>
            {tagline && <p className="mt-3 max-w-sm text-xs leading-5" style={{ color: secondaryText }}>{tagline}</p>}
          </div>

          <div className="relative mt-5 flex-1 border-t" style={{ borderColor: cardBorder }}>
            {services.map((service, index) => (
              <div key={service.id} className="flex items-start gap-3 border-b py-3.5" style={{ borderColor: cardBorder }}>
                <span className="mt-0.5 w-7 shrink-0 font-mono text-[10px] font-semibold tabular-nums" style={{ color: kickerColor }}>{String(index + 1).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 font-display text-[15px] font-bold leading-5">{service.name}</p>
                  {service.description && <p className="mt-1 line-clamp-2 text-[10px] leading-4" style={{ color: secondaryText }}>{service.description}</p>}
                </div>
                <p className="max-w-[42%] shrink-0 rounded-lg px-2.5 py-1.5 text-right font-mono text-[11px] font-bold leading-tight tabular-nums" style={{ backgroundColor: surface, color: textOnSurface }}>{formatPrice(service.price)}</p>
              </div>
            ))}
          </div>

          <div className="relative mt-4 flex items-center justify-between gap-3 rounded-2xl p-3.5" style={{ backgroundColor: surface }}>
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em]" style={{ color: kickerColor }}>LET&apos;S GET STARTED</p>
              <p className="mt-1 truncate text-xs font-bold" style={{ color: textOnSurface }}>{businessPhone || businessName}</p>
              <p className="mt-1 truncate text-[9px]" style={{ color: dark ? secondaryText : '#596579' }}>{storefrontUrl.replace(/^https?:\/\//, '')}</p>
            </div>
            <QrBlock qrCode={qrCode} label="SCAN TO EXPLORE" />
          </div>
        </>
      )}
      {kind === 'product' && <p className="relative mt-3 truncate text-center text-[9px] font-medium tracking-wide" style={{ color: secondaryText }}>{storefrontUrl.replace(/^https?:\/\//, '')}</p>}
    </article>
  )
}

function QrBlock({ qrCode, label, compact = false }: { qrCode: string; label: string; compact?: boolean }) {
  return (
    <div className={`flex shrink-0 items-center gap-2 rounded-2xl bg-white ${compact ? 'p-1.5' : 'p-2'}`}>
      {qrCode
        ? <img src={qrCode} alt="" className={`${compact ? 'h-[54px] w-[54px]' : 'h-[70px] w-[70px]'}`} />
        : <div className={`flex items-center justify-center rounded-lg bg-bg ${compact ? 'h-[54px] w-[54px]' : 'h-[70px] w-[70px]'}`}><QrCode className="h-7 w-7 text-blue" /></div>}
      <span className="max-w-[58px] text-[8px] font-bold leading-3 tracking-[0.12em] text-ink">{label}</span>
    </div>
  )
}

export default function StorefrontGraphicsPage() {
  const cardRef = useRef<HTMLElement>(null)
  const [business, setBusiness] = useState<BusinessDetails | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [services, setServices] = useState<ServiceRecord[]>([])
  const [settings, setSettings] = useState<StorefrontSettings | null>(null)
  const [selectedProductId, setSelectedProductId] = useState('')
  const [selectedServiceIds, setSelectedServiceIds] = useState<number[]>([])
  const [kind, setKind] = useState<CardKind>('product')
  const [design, setDesign] = useState<DesignStyle>('midnight')
  const [accentColor, setAccentColor] = useState('#4683EC')
  const [tagline, setTagline] = useState('')
  const [qrCode, setQrCode] = useState('')
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')
  const [qrError, setQrError] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const current = await getBusiness() as BusinessDetails | null
        if (!active) return
        if (!current) {
          setError('Set up a business profile before making shareable graphics.')
          return
        }
        setBusiness(current)
        const [inventoryResult, serviceResult, settingsResult] = await Promise.all([
          getInventory(current.id),
          getServices(current.id),
          getStorefrontSettings(current.id),
        ])
        if (!active) return
        if ('error' in inventoryResult) toast.error(`Products: ${inventoryResult.error}`)
        else {
          setProducts(inventoryResult.data as Product[])
          const first = inventoryResult.data.find((item) => item.is_visible_on_storefront && Number(item.selling_price) > 0 && item.quantity_in_stock > 0)
          if (first) setSelectedProductId(String(first.id))
        }
        if (!serviceResult.success) toast.error(`Services: ${serviceResult.error}`)
        else setServices(serviceResult.data)
        if (!settingsResult.success) {
          setError(settingsResult.error || 'Storefront settings could not be loaded.')
          return
        }
        setSettings(settingsResult.data as StorefrontSettings)
        setAccentColor(safeColor((settingsResult.data as StorefrontSettings).accent_color, '#4683EC'))
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Your shareable graphics could not be prepared.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void load()
    return () => { active = false }
  }, [])

  const businessName = business?.name?.trim() || 'Your business'
  const phone = business?.phone?.trim() || business?.business_phone?.trim() || ''
  const storefrontUrl = settings?.slug ? getStorefrontUrl(settings.slug, true) : ''
  const primaryColor = safeColor(settings?.primary_color, '#4683EC')
  const selectedProduct = products.find((product) => String(product.id) === selectedProductId) || null
  const visibleServices = services.filter((service) => service.is_visible_on_storefront)
  const selectedServices = visibleServices.filter((service) => selectedServiceIds.includes(service.id))
  const productUrl = selectedProduct && storefrontUrl
    ? `${storefrontUrl}/products/${encodeURIComponent(selectedProduct.id)}`
    : ''
  const cardUrl = kind === 'product' ? productUrl : storefrontUrl ? `${storefrontUrl}#services` : ''
  const canExport = Boolean(settings?.is_published && cardUrl && qrCode && (kind === 'product'
    ? selectedProduct?.is_visible_on_storefront && Number(selectedProduct.selling_price) > 0 && selectedProduct.quantity_in_stock > 0
    : selectedServices.length > 0))

  useEffect(() => {
    let active = true
    setQrCode('')
    setQrError('')
    if (!cardUrl) return () => { active = false }
    QRCode.toDataURL(cardUrl, {
      errorCorrectionLevel: 'H',
      margin: 2,
      width: 320,
      color: { dark: '#06122B', light: '#FFFFFF' },
    }).then((dataUrl) => {
      if (active) setQrCode(dataUrl)
    }).catch((qrGenerationError: unknown) => {
      if (active) setQrError(qrGenerationError instanceof Error ? qrGenerationError.message : 'The QR code could not be created.')
    })
    return () => { active = false }
  }, [cardUrl])

  const toggleService = (serviceId: number) => {
    setSelectedServiceIds((current) => {
      if (current.includes(serviceId)) return current.filter((id) => id !== serviceId)
      if (current.length >= MAX_SERVICES_PER_CARD) {
        toast.error(`Choose up to ${MAX_SERVICES_PER_CARD} services for one card.`)
        return current
      }
      return [...current, serviceId]
    })
  }

  const downloadCard = async () => {
    if (!cardRef.current || !canExport) return
    setExporting(true)
    try {
      await Promise.all(Array.from(cardRef.current.querySelectorAll('img')).map(async (image) => {
        if (image.complete) {
          if (!image.naturalWidth) throw new Error('An image could not be loaded for your design.')
          return
        }
        await new Promise<void>((resolve, reject) => {
          image.addEventListener('load', () => resolve(), { once: true })
          image.addEventListener('error', () => reject(new Error('An image could not be loaded for your design.')), { once: true })
        })
      }))
      if ('fonts' in document) await document.fonts.ready
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: null,
        scale: Math.max(2, Math.min(window.devicePixelRatio || 2, 3)),
        useCORS: true,
        logging: false,
      })
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((file) => file ? resolve(file) : reject(new Error('Your PNG could not be created.')), 'image/png', 1)
      })
      const link = document.createElement('a')
      const subject = kind === 'product' ? selectedProduct?.product_name || 'product' : 'service-rate-card'
      link.download = `${safeFilename(subject)}-${design}.png`
      link.href = URL.createObjectURL(blob)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60000)
      toast.success('Your shareable PNG is ready')
    } catch (exportError) {
      toast.error(exportError instanceof Error ? exportError.message : 'The image could not be exported. Please try again.')
    } finally {
      setExporting(false)
    }
  }

  const shareLink = async () => {
    if (!cardUrl) return
    try {
      await navigator.clipboard.writeText(cardUrl)
      toast.success('QR destination link copied')
    } catch {
      toast.error('Could not copy the link. Please copy it manually.')
    }
  }

  const currentCard = useMemo(() => ({
    businessName,
    businessPhone: phone,
    logo: business?.logo,
    product: selectedProduct,
    services: selectedServices,
    storefrontUrl,
    qrCode,
    primaryColor,
    accentColor: safeColor(accentColor, primaryColor),
    design,
    tagline: tagline.trim(),
  }), [businessName, phone, business?.logo, selectedProduct, selectedServices, storefrontUrl, qrCode, primaryColor, accentColor, design, tagline])

  if (loading) return <main className="dashboard-page"><div className="mx-auto max-w-6xl animate-pulse rounded-2xl border border-border bg-surface p-8 text-sm text-text-muted">Preparing your graphics studio…</div></main>

  if (error || !business || !settings) {
    return (
      <main className="dashboard-page">
        <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" /><div><h1 className="font-display text-xl font-semibold text-ink">Graphics studio unavailable</h1><p className="mt-2 text-sm text-text-secondary">{error || 'Set up your storefront before creating shareable graphics.'}</p><Link href="/dashboard/storefront" className="mt-4 inline-flex min-h-10 items-center font-semibold text-blue hover:underline">Go to your storefront</Link></div></div>
        </div>
      </main>
    )
  }

  return (
    <main className="dashboard-page">
      <div className="mx-auto max-w-7xl">
        <PageHeader eyebrow="Storefront · creative studio" title="Share something worth keeping." description="Turn a product into a polished post or bundle your services into a ready-to-share rate card." />

        {!settings.is_published && <div role="status" className="mb-5 flex items-start gap-3 rounded-xl border border-warning/20 bg-warning/5 p-4 text-sm text-text-secondary"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" /><p>Publish your storefront before downloading graphics. Their QR codes lead to your public shop.</p></div>}

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(300px,.8fr)_minmax(0,1.2fr)]">
          <section className="space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6" aria-label="Graphic settings">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-bg p-1">
              <button type="button" onClick={() => setKind('product')} aria-pressed={kind === 'product'} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold transition ${kind === 'product' ? 'bg-ink text-white shadow-sm' : 'text-text-secondary hover:text-ink'}`}><ShoppingBag className="h-4 w-4" />Product post</button>
              <button type="button" onClick={() => setKind('services')} aria-pressed={kind === 'services'} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold transition ${kind === 'services' ? 'bg-ink text-white shadow-sm' : 'text-text-secondary hover:text-ink'}`}><Scissors className="h-4 w-4" />Service rate card</button>
            </div>

            {kind === 'product' ? (
              <div>
                <label htmlFor="graphic-product" className="text-sm font-semibold text-ink">Choose a product</label>
                {products.length ? <select id="graphic-product" value={selectedProductId} onChange={(event) => setSelectedProductId(event.target.value)} className="dashboard-input mt-2 w-full px-3 text-sm">
                  <option value="">Select a product</option>
                  {products.map((product) => <option key={product.id} value={product.id}>{product.product_name}{!product.is_visible_on_storefront ? ' · hidden from shop' : Number(product.selling_price) <= 0 ? ' · add a price' : product.quantity_in_stock <= 0 ? ' · out of stock' : ''}</option>)}
                </select> : <div className="mt-2 rounded-xl border border-dashed border-border p-4 text-sm text-text-secondary">Add a product to your inventory first. <Link href="/dashboard/inventory" className="font-semibold text-blue underline">Open inventory</Link></div>}
                {selectedProduct && (!selectedProduct.is_visible_on_storefront || Number(selectedProduct.selling_price) <= 0 || selectedProduct.quantity_in_stock <= 0) && <p className="mt-2 text-xs text-warning">Show this product on your storefront, keep it in stock, and set a price before sharing a purchase QR.</p>}
              </div>
            ) : (
              <div>
                <div className="flex items-end justify-between gap-3"><div><h2 className="text-sm font-semibold text-ink">Pick services for your rate card</h2><p className="mt-1 text-xs text-text-muted">Up to {MAX_SERVICES_PER_CARD} per image.</p></div><Link href="/dashboard/storefront/services" className="text-xs font-semibold text-blue hover:underline">Manage services</Link></div>
                {visibleServices.length ? <div className="mt-3 space-y-2">{visibleServices.map((service) => {
                  const checked = selectedServiceIds.includes(service.id)
                  return <label key={service.id} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${checked ? 'border-blue bg-blue/5' : 'border-border hover:border-blue/30'}`}><input type="checkbox" checked={checked} onChange={() => toggleService(service.id)} className="h-4 w-4 accent-blue" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-ink">{service.name}</span>{service.description && <span className="mt-0.5 block truncate text-xs text-text-muted">{service.description}</span>}</span><span className="shrink-0 font-mono text-xs font-semibold text-ink">{formatPrice(service.price)}</span></label>
                })}</div> : <div className="mt-3 rounded-xl border border-dashed border-border p-4 text-sm text-text-secondary">Add and show services on your storefront to include them here. <Link href="/dashboard/storefront/services" className="font-semibold text-blue underline">Manage services</Link></div>}
                <p className="mt-2 text-right text-xs text-text-muted">{selectedServices.length}/{MAX_SERVICES_PER_CARD} selected</p>
              </div>
            )}

            <div>
              <label htmlFor="graphic-tagline" className="text-sm font-semibold text-ink">Add a personal line <span className="font-normal text-text-muted">(optional)</span></label>
              <Input id="graphic-tagline" value={tagline} onChange={(event) => setTagline(event.target.value)} maxLength={90} placeholder={kind === 'product' ? 'A little something you’ll love' : 'Thoughtful service, made just for you'} className="mt-2" />
            </div>

            <div>
              <div className="flex items-center gap-2"><Palette className="h-4 w-4 text-blue" /><p className="text-sm font-semibold text-ink">Make it yours</p></div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {DESIGNS.map((option) => <button key={option.id} type="button" onClick={() => setDesign(option.id)} aria-pressed={design === option.id} className={`rounded-xl border p-2 text-left transition ${design === option.id ? 'border-blue ring-2 ring-blue/15' : 'border-border hover:border-blue/30'}`}><span className={`block h-10 rounded-lg ${option.id === 'midnight' ? 'bg-gradient-to-br from-[#06122B] to-[#25456F]' : option.id === 'studio' ? 'border border-border bg-gradient-to-br from-white to-[#EAF0FA]' : 'bg-gradient-to-br from-[#4683EC] to-[#4954F1]'}`} /><span className="mt-2 block text-xs font-semibold text-ink">{option.name}</span><span className="mt-0.5 block text-[10px] leading-4 text-text-muted">{option.description}</span></button>)}
              </div>
              <label htmlFor="graphic-accent" className="mt-3 flex min-h-12 items-center gap-3 rounded-xl border border-border bg-bg p-2.5"><input id="graphic-accent" type="color" value={safeColor(accentColor, primaryColor)} onChange={(event) => setAccentColor(event.target.value)} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" /><span className="text-xs font-medium text-text-secondary">Accent color</span><span className="ml-auto font-mono text-xs uppercase text-text-muted">{safeColor(accentColor, primaryColor)}</span></label>
            </div>

            <div className="rounded-xl border border-blue/15 bg-blue/5 p-4 text-xs leading-5 text-text-secondary"><Sparkles className="mr-2 inline h-4 w-4 text-blue" />Your logo, store details, product photo, and live QR are composed into a crisp social-ready image.</div>
          </section>

          <section className="min-w-0 rounded-2xl border border-border bg-bg p-4 shadow-[var(--shadow-card)] sm:p-6" aria-labelledby="graphic-preview-heading">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><h2 id="graphic-preview-heading" className="font-display text-lg font-semibold text-ink">Live preview</h2><p className="mt-1 text-xs text-text-muted">Portrait format · optimized for social sharing</p></div>
              <Button onClick={() => void downloadCard()} disabled={!canExport || exporting} className="dashboard-primary min-h-11"><Download className="h-4 w-4" />{exporting ? 'Preparing PNG…' : 'Download PNG'}</Button>
            </div>
            {kind === 'product' && !selectedProduct ? (
              <div className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 text-center"><ShoppingBag className="h-10 w-10 text-blue" /><p className="mt-4 font-semibold text-ink">Choose a product to start</p><p className="mt-2 max-w-xs text-sm text-text-secondary">Its photo, description, price, and shop QR will appear in your design.</p></div>
            ) : kind === 'services' && !selectedServices.length ? (
              <div className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 text-center"><Scissors className="h-10 w-10 text-blue" /><p className="mt-4 font-semibold text-ink">Choose services for your card</p><p className="mt-2 max-w-xs text-sm text-text-secondary">Select your services to see their rates laid out in a custom rate card.</p></div>
            ) : (
              <div className="overflow-x-auto rounded-xl bg-ink/[0.04] p-2 sm:p-4">
                <div className="min-w-[340px]">
                  {qrError ? <p role="alert" className="p-8 text-center text-sm text-negative">{qrError}</p> : !qrCode ? <div className={`mx-auto w-full max-w-[540px] animate-pulse rounded-[28px] bg-surface ${kind === 'product' ? 'aspect-[4/5]' : 'min-h-[650px]'}`} /> : (
                    <ShareCard cardRef={cardRef} {...currentCard} kind={kind} />
                  )}
                </div>
              </div>
            )}
            {settings.is_published && cardUrl && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted"><span className="break-all">{cardUrl}</span><Button variant="outline" size="sm" onClick={() => void shareLink()} className="min-h-9 shrink-0"><ExternalLink className="h-3.5 w-3.5" />Copy QR link</Button></div>}
            {kind === 'product' && selectedProduct && !selectedProduct.image && <p className="mt-3 text-xs text-text-muted">Add a product photo in Inventory for a more vivid graphic.</p>}
            {!business.logo && <p className="mt-3 text-xs text-text-muted">Add your business logo in <Link href="/dashboard/settings" className="font-semibold text-blue underline">Business details</Link> to include it on your cards.</p>}
          </section>
        </div>
      </div>
    </main>
  )
}
