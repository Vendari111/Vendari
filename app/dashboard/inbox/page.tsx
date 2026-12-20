import { Bot, Facebook, Instagram, MessageCircle, PackageCheck, ShoppingBag } from 'lucide-react'

const channels = [
  { name: 'WhatsApp Business', detail: 'Customer chats and product questions', icon: MessageCircle, color: 'bg-[#25D366]/10 text-[#25D366]' },
  { name: 'Instagram', detail: 'Messages from your Instagram business account', icon: Instagram, color: 'bg-fuchsia-500/10 text-fuchsia-600' },
  { name: 'Facebook Messenger', detail: 'Messages from your Facebook business page', icon: Facebook, color: 'bg-blue/10 text-blue' },
]

export default function UnifiedInboxPage() {
  return (
    <main className="dashboard-page md:pl-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <section className="relative overflow-hidden rounded-3xl border border-blue/15 bg-surface p-6 shadow-[var(--shadow-card)] sm:p-10">
          <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-blue/10 blur-3xl" aria-hidden="true" />
          <div className="relative max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-blue/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-blue">
              <span className="h-1.5 w-1.5 rounded-full bg-blue" />
              Coming soon
            </span>
            <h1 className="mt-5 font-display text-3xl font-semibold leading-tight text-ink sm:text-5xl">
              Every customer conversation, together in one inbox.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-text-secondary">
              Connect your business messaging channels, keep conversations beside your customer and inventory context, and let Vendari AI help customers find the right products and storefront checkout—even when you&apos;re away.
            </p>
          </div>
        </section>

        <section>
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue">Channels in the works</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-ink">Your business chats, connected.</h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {channels.map(({ name, detail, icon: Icon, color }) => (
              <article key={name} className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
                <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-lg font-semibold text-ink">{name}</h3>
                <p className="mt-2 text-sm leading-6 text-text-secondary">{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <article className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet/10 text-violet">
              <Bot className="h-5 w-5" />
            </span>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-blue">Vendari AI assistant</p>
            <h2 className="mt-2 font-display text-2xl font-semibold text-ink">Helpful answers, grounded in your business.</h2>
            <p className="mt-3 text-sm leading-6 text-text-secondary">
              The planned assistant will use your current inventory and storefront details to answer product questions, recommend available items, and guide customers to checkout. You stay in control of your business conversations and payment decisions.
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-ink p-6 text-white shadow-sm sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue">From chat to checkout</p>
            <div className="mt-5 space-y-3">
              {[
                { label: 'Understand what the customer needs', icon: MessageCircle },
                { label: 'Suggest products that are in stock', icon: PackageCheck },
                { label: 'Share the right storefront product or checkout', icon: ShoppingBag },
              ].map(({ label, icon: Icon }, index) => (
                <div key={label} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue/20 text-xs font-semibold text-blue">{index + 1}</span>
                  <Icon className="mt-1 h-4 w-4 shrink-0 text-white/65" />
                  <p className="text-sm leading-6 text-white/85">{label}</p>
                </div>
              ))}
            </div>
          </article>
        </section>
      </div>
    </main>
  )
}
