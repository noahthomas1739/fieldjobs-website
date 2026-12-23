export class RequestError extends Error {
  constructor(message: string, readonly status: number, readonly data: Record<string, unknown>) {
    super(message)
  }
}

/**
 * JSON request with one error shape. `error.message` is written for people:
 * the server's own explanation when it gives one, otherwise what to do next.
 */
export async function request<T = Record<string, unknown>>(url: string, options: { method?: string; body?: unknown; signal?: AbortSignal; keepalive?: boolean } = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers: options.body === undefined || options.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : options.body instanceof FormData ? options.body : JSON.stringify(options.body),
      signal: options.signal,
      keepalive: options.keepalive,
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new RequestError('You seem to be offline. Check your connection and try again.', 0, {})
  }
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
  if (!response.ok || data.success === false) {
    const reason = [data.message, data.error].find((value) => typeof value === 'string' && value)
    throw new RequestError(response.status >= 500 || !reason ? 'Something went wrong on our side. Try again in a moment.' : String(reason), response.status, data)
  }
  return data as T
}

export const errorText = (error: unknown) =>
  error instanceof RequestError ? error.message : 'Something went wrong. Try again in a moment.'
