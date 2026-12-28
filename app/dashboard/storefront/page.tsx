'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Facebook,
  Globe,
  ImagePlus,
  Instagram,
  Link2,
  Music2,
  Rocket,
  Scissors,
  Settings2,
  Store,
  Wand2,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageSkeleton } from '@/components/ui/skeleton'
import {
  checkStorefrontSlug,
  getBusiness,
  getStorefrontSettings,
  launchStorefront,
  updateBusiness,
  updateStorefrontSettings,
  uploadStorefrontBanner,
} from '@/app/actions/business'
import { getStorefrontUrl } from '@/lib/storefront'
import { STOREFRONT_THEMES } from '@/lib/storefront-themes'
import { extractBrandColors } from '@/lib/brand-colors'
import { StorefrontThemePreview } from '@/components/dashboard/storefront-theme-preview'
import { PageHeader } from '@/components/dashboard/PageHeader'

const VENDARI_BLUE = '#4683EC'
const SOCIAL_PLATFORMS = [
  { key: 'instagram', label: 'Instagram', icon: Instagram },
  { key: 'facebook', label: 'Facebook', icon: Facebook },
  { key: 'tiktok', label: 'TikTok', icon: Music2 },
  { key: 'twitter', label: 'Twitter/X', icon: Globe },
] as const
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

export default function StorefrontPage() {
  const [business, setBusiness] = useState<any>(null)
  const [settings, setSettings] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [launching, setLaunching] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [slugDraft, setSlugDraft] = useState('')
  const [slugStatus, setSlugStatus] = useState<{ available: boolean; message: string } | null>(null)
  const [checkingSlug, setCheckingSlug] = useState(false)
  const [uploadingMedia, setUploadingMedia] = useState<'logo' | 'banner' | null>(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const current = await getBusiness()
        if (!active) return
        if (!current) {
          setLoadError('Set up a business profile before managing your storefront.')
          return
        }
        setBusiness(current)
        const result = await getStorefrontSettings(current.id)
        if (!active) return
        if (!result.success) setLoadError(result.error || 'Unable to load storefront settings.')
        else if (result.data) {
          setSettings(result.data)
          setSlugDraft(result.data.slug || '')
        }
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load storefront settings.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!slugDraft || !business) {
      setSlugStatus(null)
      return
    }
    let active = true
    const timeout = window.setTimeout(async () => {
      setCheckingSlug(true)
      try {
        const result = await checkStorefrontSlug(slugDraft)
        if (!active) return
        if (result.success) setSlugStatus({ available: !!result.data.available, message: result.data.message })
        else setSlugStatus({ available: false, message: result.error || 'Unable to check this store name.' })
      } catch (error) {
        if (active) setSlugStatus({ available: false, message: error instanceof Error ? error.message : 'Unable to check this store name.' })
      } finally {
        if (active) setCheckingSlug(false)
      }
    }, 350)
    return () => {
      active = false
      window.clearTimeout(timeout)
    }
  }, [slugDraft, business])

  const storefrontUrl = useMemo(
    () => settings?.slug ? getStorefrontUrl(settings.slug, true) : '',
    [settings?.slug],
  )
  const shareMessage = settings?.slug ? `Shop with us online: ${storefrontUrl}` : ''

  const updateSetting = (key: string, value: unknown) => {
    setSettings((current: any) => current ? { ...current, [key]: value } : current)
  }

  const copyText = async (value: string, label: string) => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      toast.success(`${label} copied`)
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}. Please copy it manually.`)
    }
  }

  const handleLaunch = async () => {
    if (!business) return
    const hint = window.prompt('Do you sell products, offer services, or both? Enter products, services, or both.', 'products')?.trim().toLowerCase()
    if (!hint || !['products', 'services', 'both'].includes(hint)) {
      toast.error('Choose products, services, or both to continue.')
      return
    }
    setLaunching(true)
    const result = await launchStorefront(business.id, hint)
    setLaunching(false)
    if (result.success && result.data) {
      setSettings(result.data)
      setSlugDraft(result.data.slug)
      toast.success('Your storefront is ready to customize.')
    } else if (result.success === false) toast.error(result.error || 'Unable to launch storefront')
  }

  const handleSave = async () => {
    if (!business || !settings) return
    setSaving(true)
    const result = await updateStorefrontSettings(business.id, {
      slug: slugDraft,
      description: settings.description || '',
      about: settings.about || '',
      whatsapp_number: settings.whatsapp_number || '',
      delivery_option: settings.delivery_option || 'both',
      primary_color: settings.primary_color || VENDARI_BLUE,
      accent_color: settings.accent_color || VENDARI_BLUE,
      storefront_label: settings.storefront_label || '',
      theme: settings.theme || 'classic',
      is_published: Boolean(settings.is_published),
      social_links: settings.social_links || {},
      opening_hours: settings.opening_hours || {},
      business_type_hint: settings.business_type_hint || '',
      product_display_mode: settings.product_display_mode || 'flexed',
    })
    setSaving(false)
    if (result.success && result.data) {
      setSettings(result.data)
      setSlugDraft(result.data.slug || '')
      toast.success('Storefront changes saved')
    } else if (result.success === false) toast.error(result.error || 'Unable to save storefront details')
  }

  const handlePublishToggle = async () => {
    if (!business || !settings) return
    setPublishing(true)
    const nextPublished = !settings.is_published
    const result = await updateStorefrontSettings(business.id, { is_published: nextPublished })
    setPublishing(false)
    if (result.success && result.data) {
      setSettings(result.data)
      toast.success(nextPublished ? 'Storefront published' : 'Storefront unpublished')
    } else if (result.success === false) toast.error(result.error || 'Unable to update storefront status')
  }

  const handleMediaUpload = async (kind: 'logo' | 'banner', file: File | undefined) => {
    if (!business || !file) return
    setUploadingMedia(kind)
    const result = kind === 'logo'
      ? await updateBusiness(business.id, { logo: file })
      : await uploadStorefrontBanner(business.id, file)
    if (result.success && kind === 'logo') {
      const palette = await extractBrandColors(file)
      if (palette) {
        const colorResult = await updateStorefrontSettings(business.id, palette)
        if (!colorResult.success) toast.error(colorResult.error || 'Logo uploaded, but colors could not be extracted.')
      }
    }
    if (result.success) {
      const refreshed = await getStorefrontSettings(business.id)
      if (refreshed.success) setSettings(refreshed.data)
      else toast.error(refreshed.error || 'Media uploaded, but storefront settings could not refresh.')
      toast.success(`${kind === 'logo' ? 'Logo' : 'Banner'} updated`)
    } else toast.error(result.error)
    setUploadingMedia(null)
  }

  if (loading) return <PageSkeleton rows={5} />

  if (!business || loadError) {
    return (
      <main className="dashboard-page">
        <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div><h1 className="font-display text-xl font-semibold text-ink">Storefront unavailable</h1><p className="mt-2 text-sm text-text-secondary">{loadError || 'Set up a business profile before managing your storefront.'}</p></div>
          </div>
        </div>
      </main>
    )
  }

  if (!settings) {
    return (
      <main className="dashboard-page">
        <div className="mx-auto max-w-5xl">
          <PageHeader eyebrow="Commerce" title="Your online storefront" description="Build a polished, shareable shop for your products and services." />
          <section className="relative overflow-hidden rounded-3xl border border-border bg-ink p-6 text-white shadow-[var(--shadow-raised)] sm:p-10">
            <div className="relative z-10 max-w-2xl">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue text-white"><Rocket className="h-5 w-5" /></span>
              <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-blue">A shop that is yours</p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Take your business online.</h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">Launch your storefront to create a unique shop link, present your catalog, and receive customer orders through the available checkout options.</p>
              <Button onClick={handleLaunch} disabled={launching} className="dashboard-primary mt-6 min-h-12 px-5"><Rocket className="mr-2 h-4 w-4" />{launching ? 'Launching…' : 'Launch storefront'}</Button>
            </div>
            <Store className="absolute -bottom-8 -right-5 h-56 w-56 text-white/[0.06]" aria-hidden="true" />
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="dashboard-page">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <PageHeader eyebrow="Commerce · online" title="Your storefront" description="Your shop, your brand, and every customer order—managed from one place." />
          <div className="mb-6 flex shrink-0 items-center gap-2">
            <span className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold ${settings.is_published ? 'bg-positive/10 text-positive' : 'bg-bg text-text-secondary'}`}><span className={`h-2 w-2 rounded-full ${settings.is_published ? 'bg-positive' : 'bg-text-muted'}`} />{settings.is_published ? 'Published' : 'Unpublished'}</span>
            <Button onClick={handlePublishToggle} disabled={publishing} className={settings.is_published ? 'min-h-11 border border-border bg-surface text-ink hover:bg-bg' : 'dashboard-primary min-h-11'}>
              {publishing ? 'Updating…' : settings.is_published ? 'Unpublish' : 'Publish shop'}
            </Button>
          </div>
        </div>

        <section className="mb-5 grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,.8fr)]">
          <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-card)]">
            <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-text-muted">Your public link</p><a href={getStorefrontUrl(settings.slug)} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sm font-semibold text-blue hover:underline">{storefrontUrl}</a></div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => void copyText(storefrontUrl, 'Storefront link')}><Copy className="mr-2 h-4 w-4" />Copy link</Button>
                <Button variant="outline" size="sm" onClick={() => void copyText(shareMessage, 'Share message')}><Link2 className="mr-2 h-4 w-4" />Share</Button>
                <a href={getStorefrontUrl(settings.slug)} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-surface px-3 text-sm font-semibold text-ink hover:bg-bg"><ExternalLink className="h-4 w-4" />Preview</a>
              </div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="font-display text-base font-semibold text-ink">Store preview</h2><p className="text-xs text-text-muted">Your selected theme and brand colors</p></div><Link href="/dashboard/storefront/customize" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-blue hover:underline"><Wand2 className="h-4 w-4" />Design studio</Link></div>
              <StorefrontThemePreview themeKey={settings.theme || 'classic'} businessName={business.name || 'Your business'} description={settings.description} primaryColor={settings.primary_color} accentColor={settings.accent_color} />
            </div>
          </div>

          <aside className="rounded-2xl border border-border bg-ink p-5 text-white shadow-[var(--shadow-card)] sm:p-6">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue">Store operations</p>
            <h2 className="mt-2 font-display text-xl font-semibold">Keep your shop current.</h2>
            <p className="mt-2 text-sm leading-6 text-white/65">Manage what customers see, add context to your brand, and keep up with new orders.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {[
                { href: '/dashboard/storefront/products', label: 'Products', icon: Store },
                { href: '/dashboard/storefront/services', label: 'Services', icon: Scissors },
                { href: '/dashboard/storefront/gallery', label: 'Gallery', icon: ImagePlus },
                { href: '/dashboard/storefront/orders', label: 'Orders', icon: ArrowRight },
              ].map(({ href, label, icon: Icon }) => <Link key={href} href={href} className="flex min-h-12 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm font-semibold text-white/90 transition-colors hover:bg-white/[0.12]"><Icon className="h-4 w-4 text-blue" />{label}<ArrowRight className="ml-auto h-3.5 w-3.5 text-white/45" /></Link>)}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-4 text-xs"><Link href="/dashboard/storefront/themes" className="font-semibold text-white/70 hover:text-white">Browse themes</Link><Link href="/dashboard/storefront/payouts" className="font-semibold text-white/70 hover:text-white">Payout history</Link><Link href="/dashboard/settings" className="font-semibold text-white/70 hover:text-white">Business details</Link></div>
          </aside>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-card)]" aria-labelledby="store-settings-heading">
          <div className="flex items-center gap-3 border-b border-border p-4 sm:p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue/10 text-blue"><Settings2 className="h-5 w-5" /></span><div><h2 id="store-settings-heading" className="font-display text-lg font-semibold text-ink">Store settings</h2><p className="text-xs text-text-muted">Control how your storefront is presented and how customers reach you.</p></div></div>
          <div className="divide-y divide-border">
            <details open className="group p-4 sm:p-5">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink"><span className="flex items-center gap-2"><Store className="h-4 w-4 text-blue" />Store identity and story</span><span className="text-xs font-medium text-text-muted group-open:hidden">Show</span><span className="hidden text-xs font-medium text-text-muted group-open:inline">Hide</span></summary>
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div><label htmlFor="storefront-slug" className="text-sm font-medium text-text-secondary">Store link name</label><div className="mt-1 flex min-w-0 items-center rounded-lg border border-border bg-bg focus-within:ring-2 focus-within:ring-blue"><span className="shrink-0 pl-3 text-xs text-text-muted">/s/</span><Input id="storefront-slug" value={slugDraft} onChange={(event) => setSlugDraft(event.target.value)} className="min-w-0 border-0 bg-transparent shadow-none focus-visible:ring-0" /></div>{slugDraft && <p className={`mt-2 flex items-center gap-2 text-xs ${slugStatus?.available ? 'text-positive' : 'text-warning'}`}>{checkingSlug ? <Wand2 className="h-3.5 w-3.5 animate-spin" /> : slugStatus?.available ? <Check className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}{slugStatus?.message || 'Checking availability…'}</p>}</div>
                <div><label htmlFor="storefront-label" className="text-sm font-medium text-text-secondary">Short storefront label</label><Input id="storefront-label" value={settings.storefront_label || ''} onChange={(event) => updateSetting('storefront_label', event.target.value)} placeholder="e.g. Made for everyday living" className="mt-1" /></div>
                <div className="lg:col-span-2"><label htmlFor="storefront-description" className="text-sm font-medium text-text-secondary">Shop introduction</label><textarea id="storefront-description" value={settings.description || ''} onChange={(event) => updateSetting('description', event.target.value)} placeholder="A clear, welcoming line about what customers can find here." className="dashboard-input mt-1 min-h-24 w-full px-3 py-2 text-sm" /><p className="mt-1 text-xs text-text-muted">Appears in the storefront introduction.</p></div>
                <div className="lg:col-span-2"><label htmlFor="storefront-about" className="text-sm font-medium text-text-secondary">About your business</label><textarea id="storefront-about" value={settings.about || ''} onChange={(event) => updateSetting('about', event.target.value)} placeholder="Tell customers your story, approach, or what makes your business different." className="dashboard-input mt-1 min-h-28 w-full px-3 py-2 text-sm" /></div>
              </div>
            </details>

            <details className="group p-4 sm:p-5">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink"><span className="flex items-center gap-2"><Wand2 className="h-4 w-4 text-blue" />Theme and visual identity</span><span className="text-xs font-medium text-text-muted group-open:hidden">Show</span><span className="hidden text-xs font-medium text-text-muted group-open:inline">Hide</span></summary>
              <div className="mt-4">
                <div className="grid gap-3 sm:grid-cols-3">{STOREFRONT_THEMES.slice(0, 3).map((preset) => { const selected = (settings.theme || 'classic') === preset.key; return <button key={preset.key} type="button" aria-pressed={selected} onClick={() => updateSetting('theme', preset.key)} className={`overflow-hidden rounded-xl border text-left transition-colors hover:shadow-md ${selected ? 'border-blue ring-2 ring-blue/20' : 'border-border'}`}><StorefrontThemePreview themeKey={preset.key} businessName={business.name || 'Your business'} description={settings.description} primaryColor={settings.primary_color} accentColor={settings.accent_color} /><span className="flex min-h-10 items-center justify-between gap-2 px-3 text-xs font-semibold text-ink">{preset.label}{selected && <Check className="h-4 w-4 text-blue" />}</span></button>})}</div>
                <Link href="/dashboard/storefront/themes" className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-blue hover:underline">Explore all themes<ArrowRight className="h-4 w-4" /></Link>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">{([['primary_color', 'Primary color'], ['accent_color', 'Accent color']] as const).map(([key, label]) => <label key={key} className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-bg p-3"><input type="color" aria-label={label} value={settings[key] || VENDARI_BLUE} onChange={(event) => updateSetting(key, event.target.value)} className="h-10 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /><span><span className="block text-xs font-semibold text-ink">{label}</span><span className="text-[11px] uppercase text-text-muted">{settings[key] || VENDARI_BLUE}</span></span></label>)}</div>
              </div>
            </details>

            <details className="group p-4 sm:p-5">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink"><span className="flex items-center gap-2"><ImagePlus className="h-4 w-4 text-blue" />Brand assets and channels</span><span className="text-xs font-medium text-text-muted group-open:hidden">Show</span><span className="hidden text-xs font-medium text-text-muted group-open:inline">Hide</span></summary>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-border p-4"><label htmlFor="storefront-logo" className="text-sm font-semibold text-ink">Store logo</label><p className="mt-1 text-xs text-text-muted">Choose an image that stays clear at small sizes.</p><Input id="storefront-logo" type="file" accept="image/*" onChange={(event) => handleMediaUpload('logo', event.target.files?.[0])} disabled={uploadingMedia !== null} className="dashboard-input mt-3" />{uploadingMedia === 'logo' && <p className="mt-2 text-xs text-blue">Uploading logo…</p>}{settings.logo && <img src={settings.logo} alt="Current store logo" className="mt-3 h-16 w-16 rounded-xl border border-border object-cover" />}</div>
                <div className="rounded-xl border border-border p-4"><label htmlFor="storefront-banner" className="text-sm font-semibold text-ink">Store banner</label><p className="mt-1 text-xs text-text-muted">A wide image sets the tone for your shop.</p><Input id="storefront-banner" type="file" accept="image/*" onChange={(event) => handleMediaUpload('banner', event.target.files?.[0])} disabled={uploadingMedia !== null} className="dashboard-input mt-3" />{uploadingMedia === 'banner' && <p className="mt-2 text-xs text-blue">Uploading banner…</p>}{settings.banner_image && <img src={settings.banner_image} alt="Current store banner" className="mt-3 h-20 w-full rounded-xl border border-border object-cover" />}</div>
                <div className="md:col-span-2"><p className="text-sm font-semibold text-ink">Social profiles</p><p className="mt-1 text-xs text-text-muted">Only profiles with a URL are shown to customers.</p><div className="mt-3 grid gap-3 sm:grid-cols-2">{SOCIAL_PLATFORMS.map(({ key, label, icon: Icon }) => <label key={key} className="relative"><span className="sr-only">{label} URL</span><Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><Input type="url" value={settings.social_links?.[key] || ''} onChange={(event) => updateSetting('social_links', { ...(settings.social_links || {}), [key]: event.target.value })} placeholder={`${label} URL (https://...)`} className="pl-10" /></label>)}</div></div>
              </div>
            </details>

            <details className="group p-4 sm:p-5">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-ink"><span className="flex items-center gap-2"><Settings2 className="h-4 w-4 text-blue" />Shopping and contact preferences</span><span className="text-xs font-medium text-text-muted group-open:hidden">Show</span><span className="hidden text-xs font-medium text-text-muted group-open:inline">Hide</span></summary>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-text-secondary">Product layout<select value={settings.product_display_mode || 'flexed'} onChange={(event) => updateSetting('product_display_mode', event.target.value)} className="dashboard-input mt-1 w-full px-3 text-sm"><option value="flexed">Grid · browse products together</option><option value="block">Editorial list · one product per row</option></select></label>
                <label className="text-sm font-medium text-text-secondary">Business type<select value={settings.business_type_hint || ''} onChange={(event) => updateSetting('business_type_hint', event.target.value)} className="dashboard-input mt-1 w-full px-3 text-sm"><option value="">Choose later</option><option value="products">Products</option><option value="services">Services</option><option value="both">Products and services</option></select><span className="mt-1 block text-xs text-text-muted">Suggests section order; it does not hide content.</span></label>
                <label className="text-sm font-medium text-text-secondary">WhatsApp contact<Input value={settings.whatsapp_number || ''} onChange={(event) => updateSetting('whatsapp_number', event.target.value)} placeholder="Country code and number" className="mt-1" /></label>
                <label className="text-sm font-medium text-text-secondary">Fulfilment options<select value={settings.delivery_option || 'both'} onChange={(event) => updateSetting('delivery_option', event.target.value)} className="dashboard-input mt-1 w-full px-3 text-sm"><option value="pickup">Pickup</option><option value="delivery">Delivery</option><option value="both">Pickup and delivery</option></select></label>
                <div className="sm:col-span-2"><p className="text-sm font-semibold text-ink">Opening hours</p><p className="mt-1 text-xs text-text-muted">Leave a day blank when it is closed or not listed.</p><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{DAYS.map((day) => <label key={day} className="text-xs font-semibold capitalize text-text-secondary">{day}<Input value={settings.opening_hours?.[day] || ''} onChange={(event) => updateSetting('opening_hours', { ...(settings.opening_hours || {}), [day]: event.target.value })} placeholder="e.g. 9am–5pm" className="mt-1" /></label>)}</div></div>
              </div>
            </details>
          </div>
          <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-border bg-surface/95 p-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between sm:px-5"><p className="text-xs text-text-muted">Remember to save your changes before leaving.</p><Button onClick={handleSave} disabled={saving || uploadingMedia !== null} className="dashboard-primary min-h-11 w-full sm:w-auto"><Check className="mr-2 h-4 w-4" />{saving ? 'Saving changes…' : 'Save storefront changes'}</Button></div>
        </section>
      </div>
    </main>
  )
}
