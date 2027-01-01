import type { ReactNode } from 'react'

type WrapperProps = {
  children: ReactNode
  className?: string
  delay?: number
  direction?: 'up' | 'left' | 'right'
}

export function HeroMotion({ children, className }: WrapperProps) {
  return <div className={className}>{children}</div>
}

export function ScrollReveal({ children, className }: WrapperProps) {
  return <div className={className}>{children}</div>
}

export function ParallaxMockup({ children, className }: WrapperProps) {
  return <div className={className}>{children}</div>
}
