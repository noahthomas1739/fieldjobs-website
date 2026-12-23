import type { ReactNode } from 'react'
import { Horizon } from '@/components/brand/Horizon'
import { Spinner } from '@/components/ui/Button'
import type { IndustryId } from '@/lib/options'

/** Every sign-in page: the form on one side, the site at night on the other. */
export function AuthShell({ aside, industry = null, lit, children }: {
  /** What stands above the skyline. */
  aside?: ReactNode
  industry?: IndustryId | null
  lit?: readonly string[]
  children: ReactNode
}) {
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] bg-white max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div aria-hidden="true" className="flex h-24 items-end overflow-hidden bg-night lg:hidden [@media(max-height:42rem)]:h-0">
        <Horizon industry={industry} lit={lit} scale={0.46} className="w-full [--focus:50vw]" />
      </div>
      <div className="flex min-w-0 flex-col px-4 pt-8 pb-14 sm:px-8 sm:pt-12 lg:py-14">
        <div className="mx-auto w-full max-w-[27rem] lg:my-auto">{children}</div>
      </div>
      <div className="on-dark bg-night text-white max-lg:hidden">
        <div className="sticky top-16 flex h-[calc(100dvh-4rem)] max-h-[64rem] min-h-[34rem] flex-col overflow-hidden">
          <div className="px-12 pt-14 xl:px-16 xl:pt-16">{aside}</div>
          <Horizon industry={industry} lit={lit} scale={1.45} className="mt-auto [--focus:26vw]" />
        </div>
      </div>
    </div>
  )
}

export function AuthHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 id="auth-title" tabIndex={-1} className="type-title text-[2rem]">{title}</h1>
      {children && <p className="mt-2 leading-relaxed text-mute wrap-anywhere">{children}</p>}
    </header>
  )
}

/** Holds the page while a link is checked or an account loads. */
export function AuthWaiting({ children }: { children: ReactNode }) {
  return (
    <AuthShell>
      <p role="status" className="flex items-center gap-3 text-lg text-mute"><Spinner className="size-5 text-brand-600" />{children}</p>
    </AuthShell>
  )
}

export const Or = ({ children }: { children: ReactNode }) => (
  <p className="my-5 flex items-center gap-4 text-sm text-mute before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{children}</p>
)
