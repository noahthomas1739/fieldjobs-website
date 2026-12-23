export const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`

/** Facts on one line. A dot stays with the fact before it, so no line ever starts with one. */
export const dotted = (facts: readonly unknown[]) => facts.filter(Boolean).join('\u00a0· ')

/** "March 4, 2027", or an empty string when there is no usable date. */
export function longDate(value: string | null | undefined) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : ''
}
