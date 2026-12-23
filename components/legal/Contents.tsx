'use client'

import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/components/ui/cn'

type Entry = { id: string; title: string }

function List({ sections, current, onChoose }: { sections: readonly Entry[]; current?: string; onChoose?: () => void }) {
  return (
    <ol className="border-l border-line text-[0.9375rem] leading-snug">
      {sections.map(({ id, title }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            onClick={onChoose}
            aria-current={current === id ? 'location' : undefined}
            className={cn('-ml-px flex min-h-9 items-center border-l-2 py-1.5 pl-4 transition-colors duration-200 pointer-coarse:min-h-11', current === id ? 'border-brand-600 font-medium text-ink' : 'border-transparent text-mute hover:text-brand-700')}
          >
            {title}
          </a>
        </li>
      ))}
    </ol>
  )
}

/** The way around a long document: beside it on wide screens, where it follows along, and folded above it on phones. */
export function Contents({ sections }: { sections: readonly Entry[] }) {
  const [current, setCurrent] = useState(sections[0]?.id)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const near = new Set<string>()
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        const id = target.getAttribute('aria-labelledby') ?? ''
        if (isIntersecting) near.add(id)
        else near.delete(id)
      }
      // The one being read is the last to have reached the top of the window.
      const reading = sections.filter(({ id }) => near.has(id)).at(-1)
      if (reading) setCurrent(reading.id)
    }, { rootMargin: '0px 0px -72% 0px' })
    for (const { id } of sections) {
      const section = document.getElementById(id)?.closest('section')
      if (section) observer.observe(section)
    }
    return () => observer.disconnect()
  }, [sections])

  return (
    <nav aria-label="On this page">
      <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto max-lg:hidden">
        <List sections={sections} current={current} />
      </div>
      <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="disclosure group rounded-lg border border-line bg-white lg:hidden">
        <summary className="flex min-h-12 list-none items-center justify-between gap-3 px-4 font-medium text-ink [&::-webkit-details-marker]:hidden">
          On this page
          <ChevronDown size={20} aria-hidden="true" className="shrink-0 text-mute transition-transform duration-300 ease-out group-open:rotate-180" />
        </summary>
        <div className="px-4 pt-1 pb-4"><List sections={sections} onChoose={() => setOpen(false)} /></div>
      </details>
    </nav>
  )
}
