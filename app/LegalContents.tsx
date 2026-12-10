import { ChevronDown } from 'lucide-react'

export default function LegalContents({
  sections,
}: {
  sections: ReadonlyArray<readonly [id: string, heading: string]>
}) {
  return (
    <nav aria-label="On this page" className="mb-8 rounded-lg border border-border bg-surface px-3 sm:px-4">
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-ink [&::-webkit-details-marker]:hidden">
          On this page
          <ChevronDown size={20} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
        </summary>
        <ol className="mb-3 ml-5 grid list-decimal gap-x-8 text-sm sm:grid-cols-2 [&>li::marker]:text-gray-500">
          {sections.map(([id, heading], index) => (
            <li key={id} value={index + 1}>
              <a href={`#${id}`} className="inline-flex min-h-11 items-center py-1 text-brand-700 underline underline-offset-2">
                {heading}
              </a>
            </li>
          ))}
        </ol>
      </details>
    </nav>
  )
}
