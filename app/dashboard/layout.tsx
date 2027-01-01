import React from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import DashboardNav from '@/components/dashboard/DashboardNav'
import NotificationBell from '@/components/dashboard/NotificationBell'
import AccountMenu from '@/components/dashboard/AccountMenu'
import { Search } from 'lucide-react'
import Link from 'next/link'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get('vendari_access')?.value
  const refreshToken = cookieStore.get('vendari_refresh')?.value
  if (!accessToken && !refreshToken) redirect('/login')

  return (
    <div className="min-h-screen bg-bg">
      <DashboardNav />
      <div className="min-h-screen pb-[calc(5.25rem+env(safe-area-inset-bottom))] transition-[padding] duration-200 md:pl-[var(--dashboard-sidebar-width,17.25rem)] md:pb-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/80 bg-surface/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-surface/90 sm:h-[72px] sm:px-6 lg:px-8">
          <Link href="/dashboard/inventory" className="hidden min-h-10 w-full max-w-[22rem] items-center gap-2 rounded-lg border border-border bg-bg px-3 text-sm text-text-muted transition-colors hover:border-blue/30 hover:bg-surface md:flex">
            <Search className="h-4 w-4" />
            <span>Search products, customers, invoices…</span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <AccountMenu />
          </div>
        </header>
        {children}
      </div>
    </div>
  )
}
