/**
 * Turns job text from employers and scraped sources into real structure.
 *
 * Upstream text arrives as plain text with leftover markdown (`_word_`,
 * `**word**`), raw HTML, or typed bullets. It is stripped to plain text first
 * (sanitizeJobText), then read back as headings, lists and paragraphs, so
 * nothing from a source is ever rendered as HTML.
 */

import { Fragment, type ReactNode } from 'react'
import { cn } from '@/components/ui/cn'
import { decodeEntities, stripHtml, cleanJobDescriptionText } from './sanitizeJobText'

export { cleanJobDescriptionText }

function parseInlineEmphasis(line: string, keyPrefix: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|(?<![a-zA-Z0-9])_[^_\n]+_(?![a-zA-Z0-9]))/g)
  return parts.filter(Boolean).map((part, i) => {
    const key = `${keyPrefix}-${i}`
    if (/^(\*\*[^*]+\*\*|__[^_]+__)$/.test(part)) return <strong key={key} className="font-semibold text-ink">{part.slice(2, -2)}</strong>
    if (/^(\*[^*\n]+\*|_[^_\n]+_)$/.test(part)) return <em key={key}>{part.slice(1, -1)}</em>
    return part
  })
}

type Block = { kind: 'heading'; text: string } | { kind: 'list'; items: string[] } | { kind: 'text'; lines: string[] }

const bullet = /^\s*(?:[•●▪◦·‣]|[-–*](?=\s)|\d{1,2}[.)](?=\s))\s*/
const boldLine = /^\s*(?:\*\*|__)([^*_]+)(?:\*\*|__)\s*:?\s*$/

function toBlocks(text: string): Block[] {
  const blocks: Block[] = []
  for (const paragraph of stripHtml(decodeEntities(text)).split(/\n\s*\n/)) {
    let open: Block | null = null
    for (const line of paragraph.split('\n')) {
      if (!line.trim()) continue
      const heading = line.match(boldLine)
      if (heading) {
        blocks.push({ kind: 'heading', text: heading[1].trim().replace(/:$/, '') })
        open = null
      } else if (bullet.test(line)) {
        const item = line.replace(bullet, '').trim()
        if (!item) continue
        const previous: Block | undefined = open ?? blocks[blocks.length - 1]
        if (previous?.kind === 'list') previous.items.push(item)
        else blocks.push({ kind: 'list', items: [item] })
        open = blocks[blocks.length - 1]
      } else if (open?.kind === 'text') {
        open.lines.push(line.trim())
      } else {
        open = { kind: 'text', lines: [line.trim()] }
        blocks.push(open)
      }
    }
  }
  return blocks
}

export function JobDescription({ text, className, oneItemPerLine }: {
  text: string | null | undefined
  className?: string
  /** For requirements and benefits, which people type one per line without bullets. */
  oneItemPerLine?: boolean
}) {
  const blocks = text ? toBlocks(text) : []
  if (!blocks.length) return null
  const only = blocks.length === 1 ? blocks[0] : null
  if (oneItemPerLine && only?.kind === 'text' && only.lines.length > 1) blocks[0] = { kind: 'list', items: only.lines }

  return (
    <div className={cn('space-y-3', className)}>
      {blocks.map((block, i) => block.kind === 'heading' ? (
        <h4 key={i} className="pt-2 font-semibold text-ink first:pt-0">{block.text}</h4>
      ) : block.kind === 'list' ? (
        <ul key={i} className="space-y-1.5">
          {block.items.map((item, j) => (
            <li key={j} className="relative pl-5 before:absolute before:top-[0.62em] before:left-0.5 before:h-0.5 before:w-2 before:rounded-full before:bg-brand-300">{parseInlineEmphasis(item, `${i}-${j}`)}</li>
          ))}
        </ul>
      ) : (
        <p key={i}>
          {block.lines.map((line, j) => <Fragment key={j}>{j > 0 && <br />}{parseInlineEmphasis(line, `${i}-${j}`)}</Fragment>)}
        </p>
      ))}
    </div>
  )
}

export default JobDescription
