import React from "react"
import type { Metadata } from 'next'
import type { Viewport } from 'next'

import { SkipLink } from '@/components/skip-link'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const siteUrl = 'https://www.vendari.name.ng'
const siteDescription = 'Vendari helps growing businesses manage sales, inventory, expenses, customers, and online storefronts, then create shareable product graphics, service rate cards, and QR business cards.'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'Vendari - Business Management App for Growing Businesses',
  description: siteDescription,
  keywords: [
    'Vendari',
    'business management app',
    'sales and inventory software',
    'online storefront',
    'product graphics maker',
    'service rate card maker',
    'QR business card',
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    title: 'Vendari - Business Management App for Growing Businesses',
    description: siteDescription,
    url: siteUrl,
    siteName: 'Vendari',
    images: [
      {
        url: '/vendari-logo-png.png',
        alt: 'Vendari logo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    site: '@vendari_ng',
    creator: '@vendari_ng',
    title: 'Vendari - Business Management App for Growing Businesses',
    description: siteDescription,
    images: ['/vendari-logo-png.png'],
  },
  generator: 'v0.app',
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
    shortcut: '/favicon.ico',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Vendari',
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'mobile-web-app-status-bar-style': 'black-translucent',
    'google-site-verification': 'e3Td5zQws0eWm1p-GORToY8Hjs20FJmXJsgz2ORne8I',
  },
}

export function generateViewport(): Viewport {
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: '#06122B',
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Vendari',
    url: siteUrl,
    logo: `${siteUrl}/vendari-logo-png.png`,
    sameAs: [
      'https://www.tiktok.com/@vendari_ng?_r=1&_t=ZS-99dm8ICiMdT',
      'https://x.com/vendari_ng',
    ],
    description: siteDescription,
  }
  const softwareJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Vendari',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: siteUrl,
    description: siteDescription,
    featureList: [
      'Sales, inventory, expense, and customer management',
      'Online storefronts with shareable QR business cards',
      'Downloadable product graphics with product purchase QR codes',
      'Downloadable service rate cards with storefront QR codes',
      'Business insights and reporting',
    ],
    publisher: {
      '@type': 'Organization',
      name: 'Vendari',
      url: siteUrl,
    },
  }

  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }}
        />
        <meta name="theme-color" content="#06122B" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Vendari" />
        <meta name="msapplication-TileColor" content="#06122B" />
        <meta name="google-site-verification" content="e3Td5zQws0eWm1p-GORToY8Hjs20FJmXJsgz2ORne8I" />
      </head>
      <body className="font-body antialiased">
        <SkipLink />
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
        <Toaster richColors closeButton position="top-right" />
      </body>
    </html>
  )
}
