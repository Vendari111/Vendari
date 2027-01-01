'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import NextImage from 'next/image'
import QRCode from 'qrcode'
import { AlertCircle, Check, Copy, Download, ExternalLink, Phone, QrCode, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/dashboard/PageHeader'
import { getBusiness, getStorefrontSettings } from '@/app/actions/business'
import { getStorefrontUrl } from '@/lib/storefront'

type BusinessSummary = {
  id: string
  name?: string
  phone?: string
  business_phone?: string
  whatsapp_number?: string
}

type StorefrontSettings = {
  slug?: string
  is_published?: boolean
  whatsapp_number?: string
  primary_color?: string
  accent_color?: string
}

const CARD_WIDTH = 2100
const CARD_HEIGHT = 1200
const INK = '#06122B'
const BLUE = '#4683EC'

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath()
  context.moveTo(x + radius, y)
  context.lineTo(x + width - radius, y)
  context.quadraticCurveTo(x + width, y, x + width, y + radius)
  context.lineTo(x + width, y + height - radius)
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height)
  context.lineTo(x + radius, y + height)
  context.quadraticCurveTo(x, y + height, x, y + height - radius)
  context.lineTo(x, y + radius)
  context.quadraticCurveTo(x, y, x + radius, y)
  context.closePath()
}

function fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number, startingSize: number) {
  let fontSize = startingSize
  context.font = `700 ${fontSize}px Arial, sans-serif`
  while (fontSize > 36 && context.measureText(text).width > maxWidth) {
    fontSize -= 2
    context.font = `700 ${fontSize}px Arial, sans-serif`
  }
  if (context.measureText(text).width > maxWidth) {
    let shortened = text
    while (shortened.length > 3 && context.measureText(`${shortened}…`).width > maxWidth) {
      shortened = shortened.slice(0, -1)
    }
    return `${shortened}…`
  }
  return text
}

function loadCardImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The store QR code could not be prepared.'))
    image.src = src
  })
}

function colorLuminance(color: string) {
  const channels = color.slice(1).match(/.{2}/g)?.map((channel) => parseInt(channel, 16) / 255)
  if (!channels || channels.length !== 3) return 0
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  )
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function cardColor(value: string | undefined, fallback: string, requireContrast = false) {
  if (!value || !/^#[\da-f]{6}$/i.test(value)) return fallback
  if (!requireContrast) return value

  const luminance = colorLuminance(value)
  const backgroundLuminance = colorLuminance(INK)
  const contrast = (Math.max(luminance, backgroundLuminance) + 0.05) /
    (Math.min(luminance, backgroundLuminance) + 0.05)
  return contrast >= 4.5 ? value : fallback
}

async function createBusinessCard(
  url: string,
  businessName: string,
  phone: string,
  primaryColor: string,
  accentColor: string,
) {
  const qrDataUrl = await QRCode.toDataURL(url, {
    errorCorrectionLevel: 'H',
    margin: 4,
    width: 850,
    color: { dark: INK, light: '#FFFFFF' },
  })
  const qrImage = await loadCardImage(qrDataUrl)

  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Your browser could not prepare the store card image.')

  context.fillStyle = INK
  context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  context.fillStyle = '#FFFFFF'
  roundedRect(context, 70, 70, 1050, 1060, 50)
  context.fill()
  context.drawImage(qrImage, 170, 175, 850, 850)

  const detailsCenter = 1630
  context.textAlign = 'center'
  context.fillStyle = primaryColor
  context.font = '600 34px Arial, sans-serif'
  context.fillText('SCAN TO VISIT OUR STORE', detailsCenter, 290)

  context.fillStyle = '#F7F9FC'
  context.font = '700 116px Arial, sans-serif'
  context.fillText(fitText(context, businessName, 820, 116), detailsCenter, 480)

  const accent = context.createLinearGradient(1320, 0, 1940, 0)
  accent.addColorStop(0, primaryColor)
  accent.addColorStop(1, accentColor)
  context.fillStyle = accent
  roundedRect(context, 1320, 684, 620, 14, 7)
  context.fill()

  context.fillStyle = primaryColor
  context.font = '600 34px Arial, sans-serif'
  context.fillText('BUSINESS LINE', detailsCenter, 776)
  context.fillStyle = '#F7F9FC'
  context.font = '700 78px Arial, sans-serif'
  context.fillText(fitText(context, phone || 'Add your phone number', 880, 78), detailsCenter, 880)

  context.fillStyle = '#CBD5E1'
  context.font = '500 38px Arial, sans-serif'
  context.fillText(url.replace(/^https?:\/\//, ''), detailsCenter, 980)

  return canvas.toDataURL('image/png')
}

export default function StorefrontSharePage() {
  const [business, setBusiness] = useState<BusinessSummary | null>(null)
  const [settings, setSettings] = useState<StorefrontSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [cardImage, setCardImage] = useState('')
  const [loadError, setLoadError] = useState('')
  const [cardError, setCardError] = useState('')

  useEffect(() => {
    let active = true

    async function loadStorefront() {
      try {
        const current = await getBusiness() as BusinessSummary | null
        if (!active) return
        if (!current) {
          setLoadError('Set up a business profile before creating a store card.')
          return
        }

        const result = await getStorefrontSettings(current.id)
        if (!active) return
        if (!result.success) {
          setLoadError(result.error || 'Your storefront details could not be loaded.')
          return
        }

        setBusiness(current)
        setSettings(result.data as StorefrontSettings)
      } catch (error) {
        if (active) setLoadError(error instanceof Error ? error.message : 'Your storefront details could not be loaded.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadStorefront()
    return () => { active = false }
  }, [])

  const businessName = business?.name?.trim() || 'Your business'
  const phone = business?.phone?.trim() || business?.business_phone?.trim() ||
    business?.whatsapp_number?.trim() || settings?.whatsapp_number?.trim() || ''
  const storeUrl = settings?.slug ? getStorefrontUrl(settings.slug, true) : ''
  const primaryColor = cardColor(settings?.primary_color, BLUE, true)
  const accentColor = cardColor(settings?.accent_color, primaryColor)
  const canShareLink = Boolean(storeUrl && settings?.is_published)
  const canDownloadCard = Boolean(cardImage && canShareLink && phone)

  useEffect(() => {
    if (!storeUrl) {
      setCardImage('')
      return
    }

    let active = true
    setCardImage('')
    setCardError('')
    createBusinessCard(storeUrl, businessName, phone, primaryColor, accentColor)
      .then((image) => { if (active) setCardImage(image) })
      .catch((error: unknown) => {
        if (active) setCardError(error instanceof Error ? error.message : 'The store card could not be created.')
      })

    return () => { active = false }
  }, [storeUrl, businessName, phone, primaryColor, accentColor])

  const copyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl)
      toast.success('Store link copied')
    } catch {
      toast.error('Could not copy the store link. Please copy it manually.')
    }
  }

  const shareStoreLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: businessName, text: `Visit ${businessName}'s online store`, url: storeUrl })
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError') toast.error('The store link could not be shared.')
      }
      return
    }
    await copyStoreLink()
  }

  if (loading) {
    return <main className="dashboard-page"><div className="mx-auto max-w-5xl animate-pulse rounded-2xl border border-border bg-surface p-8 text-sm text-text-muted">Preparing your store card…</div></main>
  }

  if (loadError || !business || !settings) {
    return (
      <main className="dashboard-page">
        <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div>
              <h1 className="font-display text-xl font-semibold text-ink">Store card unavailable</h1>
              <p className="mt-2 text-sm text-text-secondary">{loadError || 'Create your storefront before making a store card.'}</p>
              <Link href="/dashboard/storefront" className="mt-4 inline-flex min-h-10 items-center font-semibold text-blue hover:underline">Go to your storefront</Link>
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (!storeUrl) {
    return (
      <main className="dashboard-page">
        <div className="mx-auto max-w-5xl">
          <PageHeader eyebrow="Storefront · share" title="Your store card" description="Create a branded QR card customers can scan to visit your store." />
          <section className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
            <p className="text-sm text-text-secondary">Your storefront needs a store link before its QR card can be created.</p>
            <Link href="/dashboard/storefront" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-gradient px-4 text-sm font-semibold text-white">Set up your store link <ExternalLink className="h-4 w-4" /></Link>
          </section>
        </div>
      </main>
    )
  }

  return (
    <main className="dashboard-page">
      <div className="mx-auto max-w-6xl">
        <PageHeader eyebrow="Storefront · share" title="Your store card" description="A bold QR code, your business details, and one simple way for customers to find your shop." />

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,.82fr)]">
          <section className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6" aria-labelledby="card-preview-heading">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue/10 text-blue"><QrCode className="h-5 w-5" /></span>
              <div><h2 id="card-preview-heading" className="font-display text-lg font-semibold text-ink">Your shareable card</h2><p className="text-xs text-text-muted">High-resolution PNG · ready for social media</p></div>
            </div>
            <div className="mt-5 rounded-2xl bg-ink p-3 sm:p-5">
              {cardImage ? (
                <NextImage src={cardImage} alt={`QR business card for ${businessName}, with a code linking to ${storeUrl}`} width={1050} height={600} unoptimized className="mx-auto h-auto w-full rounded-xl shadow-xl" />
              ) : (
                <div className="mx-auto flex aspect-[7/4] w-full animate-pulse items-center justify-center rounded-xl bg-white/10 text-sm text-white/70">{cardError || 'Creating your card…'}</div>
              )}
            </div>
            {cardError && <p role="alert" className="mt-3 text-sm text-negative">{cardError}</p>}
            {!phone && <p className="mt-3 flex items-start gap-2 text-sm text-warning"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />Add a business phone number in <Link href="/dashboard/settings" className="font-semibold underline">Business details</Link> before downloading your card.</p>}
            {!settings.is_published && <p className="mt-3 flex items-start gap-2 text-sm text-warning"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />Publish your storefront before sharing its QR code with customers.</p>}
          </section>

          <aside className="space-y-4">
            <section className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
              <h2 className="font-display text-lg font-semibold text-ink">Share your storefront</h2>
              <p className="mt-1 text-sm leading-6 text-text-secondary">Download the card as a PNG for posts, stories, and messages. The QR code opens your store link.</p>
              <Button
                onClick={() => {
                  const downloadLink = document.createElement('a')
                  downloadLink.href = cardImage
                  downloadLink.download = `${settings.slug}-store-card.png`
                  downloadLink.click()
                }}
                disabled={!canDownloadCard}
                className="dashboard-primary mt-5 min-h-12 w-full"
              >
                <Download className="h-4 w-4" />Download PNG
              </Button>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => void shareStoreLink()} disabled={!canShareLink} className="min-h-11"><Share2 className="h-4 w-4" />Share link</Button>
                <Button variant="outline" onClick={() => void copyStoreLink()} disabled={!storeUrl} className="min-h-11"><Copy className="h-4 w-4" />Copy link</Button>
              </div>
              <a href={storeUrl} target="_blank" rel="noreferrer" className="mt-4 flex min-h-11 items-center justify-center gap-2 break-all rounded-lg bg-bg px-3 text-center text-sm font-semibold text-blue hover:underline">
                <ExternalLink className="h-4 w-4 shrink-0" />{storeUrl}
              </a>
            </section>

            <section className="rounded-2xl border border-blue/15 bg-blue/5 p-5">
              <div className="flex items-center gap-2 text-ink"><Phone className="h-4 w-4 text-blue" /><h2 className="font-semibold">Details on your card</h2></div>
              <div className="mt-3 space-y-2 text-sm text-text-secondary">
                <p className="flex items-center gap-2"><Check className="h-4 w-4 text-positive" />{businessName}</p>
                <p className="flex items-center gap-2"><Check className="h-4 w-4 text-positive" />{phone || 'Phone number — add it in Business details'}</p>
                <p className="flex items-center gap-2"><Check className="h-4 w-4 text-positive" />A QR code linking to your store</p>
              </div>
              <Link href="/dashboard/storefront" className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-blue hover:underline">Manage storefront publishing</Link>
            </section>
          </aside>
        </div>
      </div>
    </main>
  )
}
