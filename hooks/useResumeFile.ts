import { useEffect, useState } from 'react'

type ResumeFile = { from: string; src: string | null; status: number; name: string }

/** The person's name, which the server puts in the file name. */
function nameFrom(header: string | null) {
  const file = header?.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  try {
    return file ? decodeURIComponent(file).replace(/\s*résumé\.pdf$/i, '') : ''
  } catch {
    return ''
  }
}

/**
 * Loads a résumé to show in a frame. It is fetched rather than framed directly,
 * so a missing file gets an explanation instead of an error page. `file` is null
 * while it loads, and `file.src` is null when it couldn't be opened.
 */
export function useResumeFile(url: string | null) {
  const [file, setFile] = useState<ResumeFile | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    let src = ''
    async function load(from: string) {
      let status = 0
      try {
        const response = await fetch(from, { signal: controller.signal, cache: 'no-store' })
        status = response.status
        if (!response.ok) throw new Error('unavailable')
        const document = await response.blob()
        if (controller.signal.aborted) return
        src = URL.createObjectURL(document)
        setFile({ from, src, status, name: nameFrom(response.headers.get('content-disposition')) })
      } catch {
        if (!controller.signal.aborted) setFile({ from, src: null, status, name: '' })
      }
    }
    void load(url)
    return () => {
      controller.abort()
      if (src) URL.revokeObjectURL(src)
    }
  }, [url, attempt])

  return {
    file: file && file.from === url ? file : null,
    retry: () => { setFile(null); setAttempt((count) => count + 1) },
  }
}
