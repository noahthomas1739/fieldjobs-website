import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from './cn'

type Variant = 'accent' | 'primary' | 'outline' | 'quiet' | 'danger' | 'on-dark' | 'on-dark-outline'
type Size = 'sm' | 'md' | 'lg'

const base = 'relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-lg text-center font-semibold ' +
  'transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-150 ease-out ' +
  'disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress'

// Filled buttons have a lip along the bottom edge that disappears when pressed, like a panel button.
const pressable = 'shadow-[inset_0_-2px_0_rgb(15_23_42/0.2)] active:translate-y-px active:shadow-[inset_0_1px_2px_rgb(15_23_42/0.25)]'

const variants: Record<Variant, string> = {
  accent: `${pressable} bg-accent-600 text-white hover:bg-accent-700`,
  primary: `${pressable} bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800`,
  danger: `${pressable} bg-stop-600 text-white hover:bg-stop-700`,
  outline: 'border border-control bg-white text-ink hover:border-brand-600 hover:bg-brand-50/50 hover:text-brand-800 active:bg-brand-50',
  quiet: 'text-brand-700 hover:bg-brand-50 active:bg-brand-100',
  'on-dark': `${pressable} bg-white text-ink hover:bg-slate-200`,
  'on-dark-outline': 'border border-white/35 text-white hover:border-white hover:bg-white/10 active:bg-white/15',
}

const sizes: Record<Size, string> = {
  sm: 'min-h-9 px-3 text-sm pointer-coarse:min-h-11',
  md: 'min-h-11 px-4 text-[0.9375rem]',
  lg: 'min-h-13 px-6 text-base',
}

export function buttonClass({ variant = 'primary', size = 'md', square, className }: {
  variant?: Variant
  size?: Size
  square?: boolean
  className?: string
} = {}) {
  return cn(base, variants[variant], sizes[size], square && (size === 'sm' ? 'w-9 px-0! pointer-coarse:w-11' : size === 'lg' ? 'w-13 px-0!' : 'w-11 px-0!'), className)
}

type Look = { variant?: Variant; size?: Size; square?: boolean; className?: string }

export function Spinner({ className = 'size-4' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className={cn('animate-spin', className)}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="2" opacity="0.25" />
      <path d="M14.250 8A6.250 6.250 0 0 0 8 1.750" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/**
 * While loading, the label keeps its width and the button keeps focus, so
 * nothing shifts and keyboard users are not sent back to the top of the page.
 */
export function Button({ variant, size, square, className, loading, children, onClick, type = 'button', ...props }: ComponentProps<'button'> & Look & { loading?: boolean }) {
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      onClick={(event) => {
        if (loading) event.preventDefault()
        else onClick?.(event)
      }}
      className={buttonClass({ variant, size, square, className })}
      {...props}
    >
      <span className={cn('inline-flex items-center justify-center gap-2 transition-opacity duration-150', loading && 'opacity-0')}>{children}</span>
      {loading && <span className="absolute inset-0 grid place-items-center animate-fade"><Spinner /></span>}
    </button>
  )
}

export function ButtonLink({ variant, size, square, className, children, ...props }: ComponentProps<typeof Link> & Look & { children: ReactNode }) {
  return <Link className={buttonClass({ variant, size, square, className })} {...props}>{children}</Link>
}

/** Underlined text action that still offers a full-height touch target. */
export const textLink = 'font-medium text-brand-700 underline decoration-brand-300 underline-offset-4 transition-colors hover:text-brand-800 hover:decoration-brand-700'
