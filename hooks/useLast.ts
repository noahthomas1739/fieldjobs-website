import { useEffect, useState } from 'react'

/** Keeps the last thing shown on screen, while a dialog closes or the next thing arrives. */
export function useLast<T>(value: T | null) {
  const [last, setLast] = useState(value)
  useEffect(() => { if (value !== null) setLast(value) }, [value])
  return value ?? last
}
