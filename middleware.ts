import { type NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

const authRoutes = ['/login', '/register', '/verify-email']
const protectedRoutes = ['/dashboard']

function hasValidAccessCookie(value?: string) {
  if (!value) return false
  try {
    const payload = JSON.parse(atob(value.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp?: number }
    return typeof payload.exp === 'number' && payload.exp * 1000 > Date.now()
  } catch {
    return false
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessCookie = request.cookies.get('vendari_access')?.value
  const refreshCookie = request.cookies.get('vendari_refresh')?.value
  const hasAccess = hasValidAccessCookie(accessCookie)
  // An expired access token can still be renewed by apiFetch with the refresh token.
  // Do not redirect to login or delete the access cookie before that renewal runs.
  const hasSession = hasAccess || Boolean(refreshCookie)
  const response = NextResponse.next()

  if (pathname === '/' && hasSession) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  if (hasSession && authRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  if (!hasSession && protectedRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}