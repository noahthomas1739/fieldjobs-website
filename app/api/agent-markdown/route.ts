import { markdownForPath, notFoundMarkdown, normalizePublicPath } from '@/lib/agent-markdown'

export const dynamic = 'force-dynamic'

const markdownHeaders = {
  'Content-Type': 'text/markdown; charset=utf-8',
  Vary: 'Accept',
  'Cache-Control': 'private, no-store',
}

export function GET(request: Request) {
  const url = new URL(request.url)
  const fromHeader = request.headers.get('x-fieldjobs-md-path')
  const path = normalizePublicPath(fromHeader || url.searchParams.get('path') || '/')
  const body = markdownForPath(path)
  if (!body) {
    return new Response(notFoundMarkdown(), { status: 404, headers: markdownHeaders })
  }
  return new Response(body, { headers: markdownHeaders })
}
