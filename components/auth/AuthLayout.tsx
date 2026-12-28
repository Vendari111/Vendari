import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, BarChart3, Boxes, ShoppingBag, Users } from 'lucide-react'

type AuthLayoutProps = {
  children: React.ReactNode
  mode: 'login' | 'signup'
}

const capabilities = [
  { icon: BarChart3, title: 'See the whole picture', detail: 'Understand sales and expenses together.' },
  { icon: Boxes, title: 'Keep operations in sync', detail: 'Connect inventory, customers, and invoices.' },
  { icon: ShoppingBag, title: 'Take your business online', detail: 'Create a storefront that feels like yours.' },
]

export function AuthLayout({ children, mode }: AuthLayoutProps) {
  return (
    <main className="min-h-[100svh] bg-bg lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(460px,0.95fr)]">
      <aside className="relative hidden min-h-[100svh] overflow-hidden bg-ink text-white lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-10 xl:px-20">
        <div className="absolute -right-36 top-1/4 h-[28rem] w-[28rem] rounded-full border border-white/10" aria-hidden="true" />
        <div className="absolute -right-20 top-[30%] h-80 w-80 rounded-full border border-white/10" aria-hidden="true" />
        <div className="absolute bottom-0 left-0 h-1/2 w-full bg-gradient-to-t from-blue/15 to-transparent" aria-hidden="true" />

        <Link href="/" className="relative z-10 inline-flex w-fit items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue">
          <Image src="/vendari-logo-png.png" alt="Vendari" width={180} height={180} className="h-12 w-auto object-contain brightness-0 invert" priority />
        </Link>

        <div className="relative z-10 my-12 max-w-2xl">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white/75">
            <span className="h-1.5 w-1.5 rounded-full bg-blue" />
            A calmer way to run your business
          </div>
          <h1 className="max-w-xl font-display text-4xl font-semibold leading-[1.08] tracking-[-0.035em] xl:text-5xl">
            Make every part of your business work together.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-white/65">
            Vendari brings your day-to-day operations into one clear workspace, so you can focus on the next good decision.
          </p>

          <div className="mt-10 space-y-3">
            {capabilities.map(({ icon: Icon, title, detail }) => (
              <div key={title} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.045] p-4 backdrop-blur-sm">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue/15 text-blue"><Icon className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white">{title}</span><span className="mt-0.5 block text-sm text-white/55">{detail}</span></span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-white/35" />
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-4 text-xs text-white/45">
          <span>Thoughtfully built for growing businesses.</span>
          <span className="inline-flex items-center gap-2"><Users className="h-4 w-4" /> Your business, in focus</span>
        </div>
      </aside>

      <section className="flex min-h-[100svh] flex-col px-5 py-5 sm:px-8 sm:py-8 lg:justify-center lg:px-12 xl:px-20">
        <div className="mx-auto flex w-full max-w-[28rem] flex-1 flex-col lg:flex-none">
          <Link href="/" className="mb-8 inline-flex w-fit items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue lg:hidden">
            <Image src="/vendari-logo-png.png" alt="Vendari" width={180} height={180} className="h-10 w-auto object-contain" priority />
          </Link>
          <div className="my-auto py-4">
            <div className="mb-7 hidden items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-text-muted lg:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-blue" />
              {mode === 'login' ? 'Your workspace is ready' : 'Start with a clear picture'}
            </div>
            {children}
          </div>
          <footer className="mx-auto mt-8 flex w-full max-w-[28rem] flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border/80 pt-4 text-xs text-text-muted">
            <span>© {new Date().getFullYear()} Vendari</span>
            <span className="flex gap-4"><Link href="/privacy" className="hover:text-ink">Privacy</Link><Link href="/terms" className="hover:text-ink">Terms</Link></span>
          </footer>
        </div>
      </section>
    </main>
  )
}
