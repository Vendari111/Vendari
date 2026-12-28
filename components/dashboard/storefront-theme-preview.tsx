'use client'

import { ArrowUpRight, Search, ShoppingBag, Sparkles } from 'lucide-react'
import { getStorefrontTheme } from '@/lib/storefront-themes'

type StorefrontThemePreviewProps = {
  themeKey: string
  businessName?: string
  description?: string
  primaryColor?: string
  accentColor?: string
  className?: string
  variant?: 'compact' | 'showcase'
}

function ProductArtwork({ index, primary, accent }: { index: number; primary: string; accent: string }) {
  return (
    <div className="relative flex h-full min-h-16 items-center justify-center overflow-hidden" style={{ background: `linear-gradient(135deg, ${primary}18, ${accent}35)` }}>
      <span className={`absolute ${index === 1 ? '-left-3 -top-5' : '-right-4 -top-6'} h-16 w-16 rounded-full bg-white/55`} />
      <span className={`absolute ${index === 2 ? '-right-2 -bottom-5' : '-left-3 -bottom-6'} h-14 w-14 rounded-full`} style={{ backgroundColor: `${accent}35` }} />
      <span className={`relative flex ${index === 1 ? 'h-11 w-9 rounded-xl' : 'h-12 w-10 rounded-[35%_35%_28%_28%]'} items-center justify-center border border-white/80 shadow-sm`} style={{ background: `linear-gradient(145deg, #fff, ${accent}90)` }} aria-hidden="true">
        <span className="h-1/2 w-1/2 rounded-full bg-white/45" />
      </span>
    </div>
  )
}

export function StorefrontThemePreview({ themeKey, businessName = 'Your business', description, primaryColor, accentColor, className = '', variant = 'compact' }: StorefrontThemePreviewProps) {
  const theme = getStorefrontTheme(themeKey)
  const showcase = variant === 'showcase'
  const primary = primaryColor || theme.primary
  const accent = accentColor || theme.accent
  const isDark = theme.key === 'noir'
  const isEditorial = theme.key === 'editorial' || theme.key === 'terracotta'
  const isBold = theme.key === 'bold' || theme.key === 'sunset'
  const previewItems = [0, 1, 2]

  return (
    <div className={`overflow-hidden border border-slate-200/80 shadow-sm ${className}`} style={{ background: theme.surface, color: theme.ink, borderRadius: theme.key === 'minimal' ? 0 : 14 }}>
      <div className={`flex ${showcase ? 'h-9 sm:h-11' : 'h-7'} items-center gap-1.5 border-b border-black/5 bg-white/90 px-3`}>
        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
        <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
        <span className="ml-2 flex-1 truncate rounded bg-slate-100 px-2 py-0.5 text-[7px] text-slate-500">Customer storefront preview</span>
        <ShoppingBag className="h-3 w-3 text-slate-500" />
      </div>
      <div className={`flex ${showcase ? 'h-11 sm:h-14 px-4 sm:px-6' : 'h-9 px-3'} items-center justify-between border-b border-black/5`} style={{ backgroundColor: isDark ? '#18181b' : '#fff', color: isDark ? '#fff' : theme.ink }}>
        <div className="flex min-w-0 items-center gap-2">
          <span className={`flex ${showcase ? 'h-7 w-7 sm:h-9 sm:w-9 text-xs sm:text-sm' : 'h-5 w-5 text-[8px]'} shrink-0 items-center justify-center rounded-full font-bold text-white`} style={{ backgroundColor: primary }}>{businessName.trim().slice(0, 1).toUpperCase() || 'V'}</span>
          <span className={`${showcase ? 'text-xs sm:text-sm' : 'text-[9px]'} truncate font-bold`}>{businessName}</span>
        </div>
        <div className={`flex items-center ${showcase ? 'gap-4 sm:gap-5' : 'gap-2'}`}>
          <span className={`${showcase ? 'text-[9px] sm:text-[11px]' : 'hidden text-[7px] sm:inline'} text-current/65`}>Shop&nbsp;&nbsp; About</span>
          <Search className={`${showcase ? 'h-4 w-4' : 'h-3 w-3'} opacity-60`} />
          <ShoppingBag className={showcase ? 'h-4 w-4' : 'h-3 w-3'} />
        </div>
      </div>
      <div className={showcase ? 'p-4 sm:p-6' : 'p-3 sm:p-4'}>
        <div className={`relative flex ${showcase ? 'min-h-[150px] sm:min-h-[190px] p-5 sm:p-7' : 'min-h-[96px] p-3'} items-center overflow-hidden ${isEditorial ? 'border-b border-current/15' : ''}`} style={{ borderRadius: isEditorial || theme.key === 'minimal' ? 0 : 10, background: isBold ? `linear-gradient(125deg, ${primary}, ${accent})` : isDark ? 'linear-gradient(135deg, #27272a, #3f3f46)' : `linear-gradient(125deg, ${theme.surface}, ${primary}18)` }}>
          {!isEditorial && <><span className={`absolute ${showcase ? '-right-7 -top-14 h-44 w-44 border-[20px]' : '-right-5 -top-10 h-28 w-28 border-[14px]'} rounded-full border-white/20`} /><span className={`absolute ${showcase ? '-bottom-14 right-20 h-36 w-36' : '-bottom-10 right-12 h-24 w-24'} rounded-full bg-white/15 blur-md`} /></>}
          <div className="relative z-10 max-w-[75%]">
            <div className={`mb-1 flex items-center gap-1 ${showcase ? 'text-[9px] sm:text-[11px]' : 'text-[7px]'} font-semibold uppercase tracking-[.18em]`} style={{ color: isBold ? '#fff' : accent }}><Sparkles className={showcase ? 'h-3 w-3' : 'h-2 w-2'} /> {theme.label} theme</div>
            <h3 className={`${isEditorial ? 'font-serif italic' : 'font-semibold'} ${showcase ? 'text-2xl sm:text-4xl' : 'text-[15px]'} leading-tight`} style={{ color: isBold ? '#fff' : theme.ink }}>{businessName}</h3>
            <p className={`mt-1 line-clamp-2 ${showcase ? 'max-w-sm text-[10px] leading-relaxed sm:mt-2 sm:text-sm' : 'text-[8px] leading-relaxed'}`} style={{ color: isBold ? 'rgba(255,255,255,.82)' : `${theme.ink}a8` }}>{description || 'Add a short introduction to your storefront.'}</p>
            <span className={`mt-2 inline-flex items-center gap-1 rounded-full ${showcase ? 'px-3 py-2 text-[9px] sm:mt-4 sm:px-4 sm:text-xs' : 'px-2 py-1 text-[7px]'} font-semibold text-white`} style={{ backgroundColor: isBold ? 'rgba(255,255,255,.2)' : primary }}>Preview shop <ArrowUpRight className={showcase ? 'h-3 w-3' : 'h-2 w-2'} /></span>
          </div>
          <div className={`absolute ${showcase ? 'bottom-4 right-6 h-28 w-20 sm:bottom-5 sm:right-10 sm:h-40 sm:w-28' : 'bottom-2 right-3 h-16 w-12'} flex rotate-6 items-center justify-center rounded-t-[40%] rounded-b-xl border border-white/70 shadow-lg`} style={{ background: `linear-gradient(145deg, #fff9, ${accent})` }} aria-hidden="true">
            <span className={`${showcase ? 'text-sm sm:text-xl' : 'text-[10px]'} font-semibold text-white`}>{businessName.trim().slice(0, 1).toUpperCase() || 'V'}</span>
          </div>
        </div>
        <div className={`mb-2 flex items-end justify-between ${showcase ? 'mt-5 sm:mt-7' : 'mt-3'}`}>
          <div><p className={`${showcase ? 'text-[9px] sm:text-[10px]' : 'text-[7px]'} font-semibold uppercase tracking-[.15em]`} style={{ color: accent }}>Catalog preview</p><p className={`${showcase ? 'text-sm sm:text-lg' : 'text-[10px]'} mt-0.5 font-semibold`}>Your products</p></div>
          <span className={`${showcase ? 'text-[9px] sm:text-[11px]' : 'text-[7px]'} text-current/55`}>Example layout</span>
        </div>
        <div className={`grid grid-cols-3 ${showcase ? 'gap-2 sm:gap-3' : 'gap-1.5'}`}>
          {previewItems.map((index) => <div key={index} className="min-w-0 overflow-hidden border border-black/5 bg-white" style={{ borderRadius: theme.key === 'minimal' ? 0 : 7 }}>
            <div className={showcase ? 'h-24 sm:h-36' : 'h-16'}><ProductArtwork index={index} primary={primary} accent={accent} /></div>
            <div className={showcase ? 'p-2 sm:p-3' : 'p-1.5'}><p className={`${showcase ? 'text-[8px] sm:text-[10px]' : 'text-[6px]'} font-semibold uppercase tracking-wide`} style={{ color: accent }}>Preview item</p><p className={`${showcase ? 'text-[10px] sm:text-sm' : 'text-[8px]'} mt-0.5 line-clamp-1 font-medium`}>Your product</p></div>
          </div>)}
        </div>
      </div>
      <div className={`flex items-center justify-between ${showcase ? 'px-4 py-3 text-[9px] sm:px-6 sm:py-4 sm:text-[11px]' : 'px-3 py-2 text-[7px]'} text-white`} style={{ background: isDark ? '#18181b' : primary }}><span>Preview only</span><span className="font-semibold">Use your own products and content</span></div>
    </div>
  )
}
