import { NextResponse } from 'next/server'

import { apiJson } from '@/lib/api-client'

export const maxDuration = 90

type ScreenshotResult = { products: unknown[]; count: number; code?: string; detail?: string }

function isRetryable(message: string) {
  const text = message.toLowerCase()
  if (text.includes('authentication') || text.includes('trial has ended') || text.includes('not set up')) return false
  return (
    text.includes('api request failed') ||
    text.includes('not responding') ||
    text.includes('ai reader') ||
    text.includes('fetch failed') ||
    text.includes('network') ||
    text.includes('bad gateway') ||
    text.includes('timeout')
  )
}

function buildUpload(images: File[]) {
  const outgoing = new FormData()
  for (const image of images) outgoing.append('images', image, image.name || 'screenshot.jpg')
  return outgoing
}

async function readScreenshots(businessId: string, images: File[]) {
  return apiJson<ScreenshotResult>(
    `/businesses/${businessId}/inventory/screenshot-import/`,
    { method: 'POST', body: buildUpload(images), timeoutMs: 90000 },
  )
}

export async function POST(request: Request) {
  const businessId = new URL(request.url).searchParams.get('businessId')?.trim()
  if (!businessId || !/^\d+$/.test(businessId)) {
    return NextResponse.json({ success: false, error: 'Business is missing. Reload the page and try again.' }, { status: 400 })
  }

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ success: false, error: 'The screenshots did not arrive. Please try again.' }, { status: 400 })
  }

  const images = formData.getAll('images').filter((value): value is File => value instanceof File && value.size > 0)
  if (!images.length) {
    return NextResponse.json({ success: false, error: 'Choose at least one screenshot or photo first.' }, { status: 400 })
  }

  try {
    const data = await readScreenshots(businessId, images)
    return NextResponse.json({ success: true, data })
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : 'Could not read these screenshots. Please try again.'
    if (!isRetryable(message)) {
      return NextResponse.json({ success: false, error: message }, { status: 502 })
    }
    await new Promise((resolve) => setTimeout(resolve, 1500))
    try {
      const data = await readScreenshots(businessId, images)
      return NextResponse.json({ success: true, data })
    } catch (retryError) {
      const retryMessage = retryError instanceof Error && retryError.message ? retryError.message : message
      return NextResponse.json({
        success: false,
        error: `${retryMessage} Please click Read products from screenshots again.`,
      }, { status: 502 })
    }
  }
}
