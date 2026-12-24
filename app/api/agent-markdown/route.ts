import { markdownForPath, notFoundMarkdown, normalizePublicPath } from '@/lib/agent-markdown'

const markdownHeaders = {
  'Content-Type': 'text/markdown; charset=utf-8',
  Vary: 'Accept',
  'Cache-Control': 'public, max-age=300',
}

export function GET(request: Request) {
  const url = new URL(request.url)
  const path = normalizePublicPath(url.searchParams.get('path') || '/')
  const body = markdownForPath(path)
  if (!body) {
    return new Response(notFoundMarkdown(), { status: 404, headers: markdownHeaders })
  }
  return new Response(body, { headers: markdownHeaders })
}
