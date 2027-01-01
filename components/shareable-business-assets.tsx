import Link from 'next/link'
import { ArrowRight, Download, QrCode, Scissors, ShoppingBag } from 'lucide-react'

const assets = [
  {
    number: '01',
    title: 'Product graphics',
    description: 'Turn a product photo, description, price, and direct-to-product QR code into a polished post.',
    icon: ShoppingBag,
    preview: (
      <div className="mx-auto flex aspect-[4/5] w-[min(100%,190px)] flex-col rounded-xl bg-[#F5EDDF] p-3 text-[#263A30] shadow-xl">
        <div className="flex items-center gap-2 border-b border-[#263A30]/15 pb-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#243B32] text-[9px] font-bold text-white">A</span>
          <span className="truncate text-[9px] font-semibold">Abeni Home</span>
          <span className="ml-auto text-[8px] text-[#5C574D]">@abenihome</span>
        </div>
        <div className="mt-2 flex min-h-0 flex-1 items-center justify-center rounded-lg bg-[#E0CFB6]">
          <div className="flex h-20 w-14 items-center justify-center rounded-t-[45%] rounded-b-md bg-gradient-to-b from-[#D9B68C] to-[#9C6742] shadow-lg">
            <span className="h-12 w-8 rounded-t-[45%] rounded-b-sm bg-[#F3D8B5]/70" />
          </div>
        </div>
        <p className="mt-2 text-[7px] font-bold uppercase tracking-[.18em] text-[#5C574D]">New in store</p>
        <p className="mt-0.5 font-serif text-sm font-bold">Handwoven vase</p>
        <div className="mt-2 flex items-end justify-between gap-1 border-t border-[#263A30]/15 pt-2">
          <span className="text-[7px] text-[#5C574D]">Scan to shop</span>
          <span className="rounded-full bg-[#243B32] px-2 py-1 text-[8px] font-bold text-white">₦18,500</span>
        </div>
      </div>
    ),
  },
  {
    number: '02',
    title: 'Service rate cards',
    description: 'Lay out your services and prices in a share-ready list, with a QR code that opens your services.',
    icon: Scissors,
    preview: (
      <div className="mx-auto flex aspect-[4/5] w-[min(100%,190px)] flex-col rounded-xl bg-gradient-to-br from-[#06132E] to-[#0A1936] p-3 text-white shadow-xl">
        <div className="flex items-center gap-2 border-b border-white/15 pb-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue text-[9px] font-bold">S</span>
          <span className="truncate text-[9px] font-semibold">Studio Nia</span>
          <span className="ml-auto text-[8px] text-white/65">@studionia</span>
        </div>
        <p className="mt-3 text-[8px] text-white/70">Thoughtful care, clear pricing</p>
        <h3 className="mt-1 font-serif text-2xl font-bold leading-none">Our price list</h3>
        <div className="mt-3 flex-1 rounded-lg bg-[#102343] px-2">
          {[
            ['01', 'Signature braids', '₦25,000'],
            ['02', 'Wash & treatment', '₦12,000'],
            ['03', 'Natural twist', '₦18,000'],
          ].map(([number, name, price]) => (
            <div key={number} className="flex items-center gap-1.5 border-b border-white/10 py-2 last:border-0">
              <span className="text-[7px] text-white/60">{number}</span>
              <span className="min-w-0 flex-1 truncate text-[8px] font-medium">{name}</span>
              <span className="text-[8px] font-bold">{price}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-white/15 pt-2">
          <span className="text-[7px] text-white/75">Scan to explore</span>
          <QrCode className="h-7 w-7 rounded bg-white p-1 text-ink" aria-hidden="true" />
        </div>
      </div>
    ),
  },
  {
    number: '03',
    title: 'QR business cards',
    description: 'Give customers a bold store QR beside your business name and phone number in a downloadable PNG.',
    icon: QrCode,
    preview: (
      <div className="mx-auto flex aspect-[7/4] w-full flex-col justify-between rounded-xl bg-[#06122B] p-3 text-white shadow-xl">
        <p className="text-[7px] font-semibold uppercase tracking-[.15em] text-blue">Scan to visit our store</p>
        <div className="flex items-center gap-3">
          <div className="flex aspect-square w-[43%] shrink-0 items-center justify-center rounded-md bg-white p-2">
            <QrCode className="h-full w-full text-ink" strokeWidth={2.4} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="break-words font-display text-lg font-bold leading-tight">Abeni Home</p>
            <span className="my-2 block h-0.5 w-10 rounded bg-blue" />
            <p className="text-[8px] font-semibold text-blue">BUSINESS LINE</p>
            <p className="mt-0.5 truncate text-[10px] font-bold">080 1234 5678</p>
            <p className="mt-2 truncate text-[7px] text-white/65">vendari.name.ng/s/abeni-home</p>
          </div>
        </div>
        <p className="text-right text-[7px] text-white/50">A shareable store card</p>
      </div>
    ),
  },
]

export function ShareableBusinessAssets() {
  return (
    <section className="border-y border-border bg-surface px-5 py-20 sm:px-8 sm:py-28" aria-labelledby="shareable-assets-heading">
      <div className="mx-auto max-w-7xl">
        <div className="grid items-end gap-6 lg:grid-cols-[1fr_.7fr]">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue">Storefront creative studio</p>
            <h2 id="shareable-assets-heading" className="mt-4 font-display text-3xl font-semibold leading-tight text-ink sm:text-5xl">
              Turn your products and services into things people can share.
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-6 text-text-secondary lg:justify-self-end">
            Create ready-to-share PNGs from the products, services, and storefront you already manage in Vendari. Your branding and QR links are built in—no separate design app required.
          </p>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {assets.map(({ number, title, description, icon: Icon, preview }) => (
            <article key={title} className="motion-hover flex flex-col rounded-2xl border border-border bg-bg p-5 sm:p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-blue">{number}</span>
                <Icon className="h-5 w-5 text-blue" aria-hidden="true" />
              </div>
              <div className="mt-5 flex min-h-[250px] items-center justify-center overflow-hidden rounded-xl bg-[#E9EDF4] p-4">
                {preview}
              </div>
              <h3 className="mt-5 font-display text-xl font-semibold text-ink">{title}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-text-secondary">{description}</p>
              <div className="mt-5 flex items-center gap-2 text-xs font-medium text-text-muted">
                <Download className="h-4 w-4 text-blue" aria-hidden="true" />
                Download a social-ready PNG
              </div>
            </article>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl bg-ink p-6 text-white sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="font-display text-xl font-semibold">Your next customer could be one scan away.</p>
            <p className="mt-1 text-sm leading-6 text-white/65">Start your Vendari workspace and make your storefront easier to find and share.</p>
          </div>
          <Link href="/register" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-brand-gradient px-5 py-3 text-sm font-semibold text-white">
            Create your account <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  )
}
