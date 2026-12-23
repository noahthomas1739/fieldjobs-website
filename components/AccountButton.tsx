import { ChevronDown } from 'lucide-react'
import type { ComponentProps } from 'react'

/** Also stands in for the menu while its code loads. */
export function AccountButton({ initial, ...props }: { initial: string } & ComponentProps<'button'>) {
  return (
    <button type="button" className="group flex min-h-11 items-center gap-2 rounded-lg px-2 text-[0.9375rem] font-medium transition-colors hover:bg-white/10 data-[state=open]:bg-white/10 max-md:hidden" {...props}>
      <span aria-hidden="true" className="grid size-8 place-items-center rounded-md bg-brand-100 text-sm font-semibold text-brand-800">{initial}</span>
      Account
      <ChevronDown size={16} aria-hidden="true" className="transition-transform duration-200 group-data-[state=open]:rotate-180" />
    </button>
  )
}
