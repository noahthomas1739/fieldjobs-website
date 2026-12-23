import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from './cn'

/** Questions that open to their answers. More than one can be open at a time. */
export function Questions({ items, className }: { items: readonly { question: string; answer: ReactNode }[]; className?: string }) {
  return (
    <div className={cn('border-t border-line', className)}>
      {items.map(({ question, answer }) => (
        <details key={question} className="disclosure group border-b border-line">
          <summary className="flex min-h-14 list-none items-center justify-between gap-4 py-3 text-lg font-medium text-ink transition-colors hover:text-brand-700 [&::-webkit-details-marker]:hidden">
            {question}
            <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-mute transition-transform duration-300 ease-out group-open:rotate-180" />
          </summary>
          <p className="max-w-2xl pb-5 leading-relaxed">{answer}</p>
        </details>
      ))}
    </div>
  )
}
