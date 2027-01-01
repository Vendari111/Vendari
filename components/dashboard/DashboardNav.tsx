'use client'

import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { BarChart3, CreditCard, Gift, HelpCircle, LayoutDashboard, LogOut, MessageCircle, MessageCircleQuestion, MoreHorizontal, Package, PanelLeftClose, PanelLeftOpen, Plus, Receipt, Settings, ShoppingCart, Store, Users, WalletCards, X } from 'lucide-react'
import { logout } from '@/app/actions/auth'

export function DashboardNav() {
  const pathname = usePathname()
  const [showMore, setShowMore] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  useEffect(() => {
    setSidebarCollapsed(window.localStorage.getItem('vendari-dashboard-sidebar-collapsed') === 'true')
  }, [])

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--dashboard-sidebar-width',
      sidebarCollapsed ? '4.5rem' : '17.25rem',
    )
  }, [sidebarCollapsed])

  const toggleSidebar = () => {
    setSidebarCollapsed((collapsed) => {
      const nextCollapsed = !collapsed
      window.localStorage.setItem('vendari-dashboard-sidebar-collapsed', String(nextCollapsed))
      return nextCollapsed
    })
  }

  const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/dashboard/sales', label: 'Sales', icon: ShoppingCart },
    { href: '/dashboard/inventory', label: 'Inventory', icon: Package },
    { href: '/dashboard/customers', label: 'Customers', icon: Users },
    { href: '/dashboard/invoices', label: 'Invoices', icon: Receipt },
    { href: '/dashboard/expenses', label: 'Expenses', icon: WalletCards },
    { href: '/dashboard/reports', label: 'Reports', icon: BarChart3 },
    { href: '/dashboard/storefront', label: 'Storefront', icon: Store },
    { href: '/dashboard/ask', label: 'Ask', icon: MessageCircleQuestion },
    { href: '/dashboard/team', label: 'Team', icon: Users },
    { href: '/dashboard/referrals', label: 'Refer & Earn', icon: Gift },
    { href: '/dashboard/storefront/payouts', label: 'Payouts', icon: CreditCard },
    { href: '/dashboard/settings/billing', label: 'Membership', icon: CreditCard },
    { href: '/dashboard/inbox', label: 'Unified Inbox', icon: MessageCircle, comingSoon: true },
    { href: '/dashboard/help', label: 'Help', icon: HelpCircle },
    { href: '/dashboard/settings', label: 'Settings', icon: Settings },
  ]

  const groups = [
    { label: 'Overview', items: navItems.filter(({ href }) => href === '/dashboard') },
    { label: 'Operations', items: navItems.filter(({ href }) => ['/dashboard/sales', '/dashboard/inventory', '/dashboard/customers', '/dashboard/invoices', '/dashboard/expenses'].includes(href)) },
    { label: 'Growth', items: navItems.filter(({ href }) => ['/dashboard/reports', '/dashboard/storefront', '/dashboard/ask'].includes(href)) },
    { label: 'Manage', items: navItems.filter(({ href }) => ['/dashboard/team', '/dashboard/referrals', '/dashboard/storefront/payouts', '/dashboard/settings/billing', '/dashboard/help', '/dashboard/settings'].includes(href)) },
  ]

  const createActions = [
    { href: '/dashboard/sales', label: 'Record sale', detail: 'Take payment or add an order', icon: ShoppingCart },
    { href: '/dashboard/inventory', label: 'Add product', detail: 'Create or restock an item', icon: Package },
    { href: '/dashboard/expenses', label: 'Add expense', detail: 'Log a business cost', icon: WalletCards },
    { href: '/dashboard/customers', label: 'Add customer', detail: 'Create a customer record', icon: Users },
    { href: '/dashboard/invoices/new', label: 'Create invoice', detail: 'Send a new invoice', icon: Receipt },
  ]

  return <>
    <aside className={`fixed inset-y-0 left-0 z-40 hidden flex-col bg-ink py-5 text-white transition-[width] duration-200 md:flex ${sidebarCollapsed ? 'w-[4.5rem] px-2' : 'w-[17.25rem] px-3'}`}>
      <div className="flex h-full flex-col overflow-hidden">
        <div className={`mb-5 flex h-12 shrink-0 items-center ${sidebarCollapsed ? 'justify-center' : 'justify-between px-1'}`}>
          {sidebarCollapsed ? (
            <button type="button" onClick={toggleSidebar} aria-label="Expand sidebar" title="Expand sidebar" className="flex h-11 w-11 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"><PanelLeftOpen className="h-5 w-5" /></button>
          ) : (
            <>
              <Link href="/dashboard" aria-label="Vendari dashboard" className="flex h-11 w-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue">
                <Image src="/vendari-dark-blue-bg.png" alt="" width={180} height={180} className="h-10 w-10 object-contain" />
              </Link>
              <button type="button" onClick={toggleSidebar} aria-label="Collapse sidebar" title="Collapse sidebar" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"><PanelLeftClose className="h-5 w-5" /></button>
            </>
          )}
        </div>
        <nav className="flex-1 overflow-y-auto overscroll-contain pb-4 pr-1 [-webkit-overflow-scrolling:touch]" aria-label="Dashboard navigation">
          {groups.map((group) => (
            <div key={group.label} className={`mb-5 ${sidebarCollapsed ? 'mb-3' : ''}`}>
              {!sidebarCollapsed && <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">{group.label}</p>}
              <div className={sidebarCollapsed ? 'space-y-1.5' : 'space-y-1'}>
                {group.items.map(({ href, label, icon: Icon, comingSoon }) => {
                  const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`))
                  return (
                    <Link key={href} href={href} aria-label={label} title={sidebarCollapsed ? label : undefined} className={`group flex min-h-11 items-center rounded-lg py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue ${sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'} ${active ? 'bg-white/[0.09] text-white shadow-[inset_3px_0_0_var(--blue)]' : 'text-white/58 hover:bg-white/[0.055] hover:text-white'}`}>
                      <Icon className={`h-[18px] w-[18px] ${active ? 'text-blue' : 'text-white/40 group-hover:text-blue'}`} />
                      {!sidebarCollapsed && <span className="flex-1">{label}</span>}
                      {!sidebarCollapsed && comingSoon && <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] font-semibold uppercase text-white/45">Soon</span>}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
        <button type="button" onClick={() => logout()} aria-label="Log out" title={sidebarCollapsed ? 'Log out' : undefined} className={`flex min-h-11 shrink-0 items-center rounded-lg text-[13px] font-medium text-white/55 hover:bg-negative/10 hover:text-negative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue ${sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'}`}><LogOut className="h-4 w-4" />{!sidebarCollapsed && 'Log out'}</button>
      </div>
    </aside>

    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border/90 bg-surface/96 px-1 pb-[env(safe-area-inset-bottom)] pt-1 shadow-[0_-10px_28px_rgba(6,18,43,0.09)] backdrop-blur md:hidden" aria-label="Mobile dashboard navigation">
      <div className="mx-auto grid max-w-md grid-cols-5 items-end">
        {[
          { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
          { href: '/dashboard/sales', label: 'Sales', icon: ShoppingCart },
          { href: null, label: 'Create', icon: Plus },
          { href: '/dashboard/inventory', label: 'Inventory', icon: Package },
          { href: '/dashboard/customers', label: 'Customers', icon: Users },
        ].map((item) => {
          if (!item.href) return (
            <button key="create" type="button" onClick={() => setShowCreate(true)} aria-label="Open quick create menu" className="group flex min-h-[58px] flex-col items-center justify-end gap-1 pb-1.5 text-[10px] font-semibold text-ink">
              <span className="flex h-12 w-12 -translate-y-3 items-center justify-center rounded-full border-4 border-surface bg-brand-gradient text-white shadow-[0_8px_20px_rgba(70,131,236,0.34)]"><Plus className="h-5 w-5" /></span>
              <span className="-mt-3">{item.label}</span>
            </button>
          )
          const active = item.href === '/dashboard' ? pathname === item.href : pathname.startsWith(item.href)
          const Icon = item.icon
          return (
            <Link key={item.href} href={item.href} className={`flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 text-[10px] font-semibold ${active ? 'text-blue' : 'text-text-muted'}`}>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${active ? 'bg-blue/10' : ''}`}><Icon className="h-[18px] w-[18px]" /></span>
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>

    {(showMore || showCreate) && (
      <>
        <button type="button" aria-label="Close quick menu" className="fixed inset-0 z-[55] bg-ink/40 backdrop-blur-[2px] md:hidden" onClick={() => { setShowMore(false); setShowCreate(false) }} />
        <div className="fixed inset-x-0 bottom-0 z-[60] max-h-[82vh] overflow-y-auto rounded-t-[24px] border-t border-border bg-surface px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-[var(--shadow-modal)] md:hidden">
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-border" />
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue">{showCreate ? 'Quick action' : 'More'}</p>
              <h2 className="mt-1 font-display text-xl font-semibold text-ink">{showCreate ? 'What do you want to do?' : 'Workspace'}</h2>
            </div>
            <button type="button" aria-label="Close menu" onClick={() => { setShowMore(false); setShowCreate(false) }} className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-text-secondary"><X className="h-5 w-5" /></button>
          </div>
          {showCreate ? (
            <div className="mt-5 grid gap-2">
              {createActions.map(({ href, label, detail, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setShowCreate(false)} className="flex min-h-[64px] items-center gap-3 rounded-xl border border-border bg-bg px-3 py-2.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-gradient text-white"><Icon className="h-[18px] w-[18px]" /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{label}</span><span className="mt-0.5 block text-xs text-text-secondary">{detail}</span></span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-2">
              {navItems.filter(({ href }) => !['/dashboard', '/dashboard/sales', '/dashboard/inventory', '/dashboard/customers'].includes(href)).map(({ href, label, icon: Icon, comingSoon }) => {
                const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(`${href}/`))
              return (
                <Link key={href} href={href} onClick={() => setShowMore(false)} className={`flex min-h-[56px] items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${active ? 'border-blue/25 bg-blue/10 text-blue' : 'border-border bg-bg text-text-secondary'}`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="min-w-0 truncate">{label}</span>
                  {comingSoon && <span className="ml-auto rounded-full bg-blue/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-blue">Soon</span>}
                </Link>
              )
              })}
            </div>
          )}
        </div>
      </>
    )}
  </>
}

export default DashboardNav
