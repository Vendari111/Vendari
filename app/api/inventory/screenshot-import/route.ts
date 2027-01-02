import { NextResponse } from 'next/server'

import { apiJson } from '@/lib/api-client'

export const maxDuration = 90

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

  const outgoing = new FormData()
  for (const image of images) outgoing.append('images', image, image.name || 'screenshot.jpg')

  try {
    const data = await apiJson<{ products: unknown[]; count: number; code?: string; detail?: string }>(
      `/businesses/${businessId}/inventory/screenshot-import/`,
      { method: 'POST', body: outgoing, timeoutMs: 90000 },
    )
    return NextResponse.json({ success: true, data })
  } catch (error) {
    const message = error instanceof Error && error.message ? error.message : 'Could not read these screenshots. Please try again.'
    return NextResponse.json({ success: false, error: message }, { status: 502 })
  }
}
