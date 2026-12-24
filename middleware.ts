// middleware.ts
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { prefersMarkdown } from '@/lib/agent-markdown'

export function middleware(request: NextRequest) {
  const hostname = request.headers.get('host') || ''
  
  // Redirect field-job.com to field-jobs.co
  if (hostname.includes('field-job.com')) {
    const url = request.nextUrl.clone()
    url.host = 'field-jobs.co'
    url.protocol = 'https'
    
    // 308 = Permanent Redirect (preserves HTTP method)
    return NextResponse.redirect(url, 308)
  }

  const path = request.nextUrl.pathname
  const skipMarkdown = path.startsWith('/_next') || path === '/robots.txt' || path === '/sitemap.xml' || path === '/llms.txt' || /\.[a-z0-9]+$/i.test(path)
  if (!skipMarkdown && prefersMarkdown(request.headers.get('accept'))) {
    const url = request.nextUrl.clone()
    url.pathname = '/api/agent-markdown'
    url.search = `?path=${encodeURIComponent(path || '/')}`
    const headers = new Headers(request.headers)
    headers.set('x-fieldjobs-md-path', path || '/')
    const markdown = NextResponse.rewrite(url, { request: { headers } })
    markdown.headers.set('Vary', 'Accept')
    return markdown
  }

  const response = NextResponse.next()
  response.headers.append('Vary', 'Accept')
  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}
