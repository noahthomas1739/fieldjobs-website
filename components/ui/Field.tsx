'use client'

import { Eye, EyeOff, X } from 'lucide-react'
import { useId, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react'
import type { Option } from '@/lib/options'
import { cn } from './cn'

const controlBase = 'block min-h-11 w-full min-w-0 text-ellipsis rounded-lg border border-control bg-white text-base text-ink ' +
  'transition-[border-color,box-shadow] duration-150 hover:border-brand-400 ' +
  'focus:border-brand-600 focus:shadow-[0_0_0_3px_var(--color-brand-200)] focus:outline-none ' +
  'aria-invalid:border-stop-600 aria-invalid:focus:shadow-[0_0_0_3px_var(--color-stop-200)] ' +
  'disabled:cursor-not-allowed disabled:border-line disabled:bg-paper disabled:text-mute'
export const controlClass = `${controlBase} px-3 py-2`

type Shared = { label: ReactNode; hint?: ReactNode; error?: string | null; optional?: boolean; hideLabel?: boolean; className?: string }

/** Label, control, hint and error, wired together for assistive technology. */
export function Field({ label, hint, error, optional, hideLabel, className, id, children }: Shared & {
  id: string
  children: (control: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => ReactNode
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className={cn('mb-1.5 flex items-baseline justify-between gap-3 text-sm font-medium text-ink', hideLabel && 'sr-only')}>
        <span>{label}</span>
        {optional && <span className="type-label text-mute">Optional</span>}
      </label>
      {children({ id, 'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined, 'aria-invalid': error ? true : undefined })}
      {error ? <p id={`${id}-error`} className="mt-1.5 animate-rise text-sm text-stop-700">{error}</p>
        : hint && <p id={`${id}-hint`} className="mt-1.5 text-sm text-mute">{hint}</p>}
    </div>
  )
}

export function TextField({ label, hint, error, optional, hideLabel, className, id, lead, ...props }: Shared & Omit<ComponentProps<'input'>, 'className'> & { lead?: ReactNode }) {
  const auto = useId()
  return (
    <Field {...{ label, hint, error, optional, hideLabel, className }} id={id || auto}>
      {(control) => lead ? (
        <span className="relative block">
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-mute">{lead}</span>
          <input {...props} {...control} className={cn(controlClass, 'pl-9')} />
        </span>
      ) : <input {...props} {...control} className={controlClass} />}
    </Field>
  )
}

export function TextArea({ label, hint, error, optional, hideLabel, className, id, ...props }: Shared & Omit<ComponentProps<'textarea'>, 'className'>) {
  const auto = useId()
  return (
    <Field {...{ label, hint, error, optional, hideLabel, className }} id={id || auto}>
      {(control) => <textarea rows={4} {...props} {...control} className={cn(controlClass, 'field-sizing-content max-h-[32rem] min-h-28 resize-y leading-relaxed')} />}
    </Field>
  )
}

export function SelectField({ label, hint, error, optional, hideLabel, className, id, options, placeholder, children, ...props }: Shared & Omit<ComponentProps<'select'>, 'className'> & {
  options?: readonly Option[]
  placeholder?: string
}) {
  const auto = useId()
  const current = String(props.value ?? props.defaultValue ?? '')
  return (
    <Field {...{ label, hint, error, optional, hideLabel, className }} id={id || auto}>
      {(control) => (
        <select {...props} {...control} className={cn(controlClass, 'select-chevron')}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {/* Older records can hold a value that is no longer offered. Keep it rather than quietly dropping it. */}
          {options && current && !options.some((option) => option.value === current) && <option value={current}>{current}</option>}
          {options?.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          {children}
        </select>
      )}
    </Field>
  )
}

export function PasswordField({ label, hint, error, className, id, ...props }: Shared & Omit<ComponentProps<'input'>, 'className' | 'type'>) {
  const auto = useId()
  const [visible, setVisible] = useState(false)
  const Icon = visible ? EyeOff : Eye
  return (
    <Field {...{ label, hint, error, className }} id={id || auto}>
      {(control) => (
        <div className="relative">
          <input {...props} {...control} type={visible ? 'text' : 'password'} className={cn(controlClass, 'pr-12')} />
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            aria-pressed={visible}
            aria-controls={control.id}
            onClick={() => setVisible((current) => !current)}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-mute transition-colors hover:text-brand-700"
          >
            <Icon size={18} aria-hidden="true" />
          </button>
        </div>
      )}
    </Field>
  )
}

export function Checkbox({ label, className, ...props }: Omit<ComponentProps<'input'>, 'className' | 'type'> & { label: ReactNode; className?: string }) {
  return (
    <label className={cn('group flex min-h-11 items-start gap-3 py-2.5 text-[0.9375rem] leading-6 text-ink has-disabled:cursor-not-allowed has-disabled:opacity-60', className)}>
      <span className="relative mt-0.5 grid size-5 shrink-0">
        <input type="checkbox" {...props} className="peer size-5 appearance-none rounded-[5px] border border-control bg-white transition-colors duration-150 checked:border-brand-600 checked:bg-brand-600 group-hover:border-brand-600" />
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="white" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute inset-0 opacity-0 peer-checked:opacity-100">
          <path pathLength={1} d="m5.500 10.250 3 3 6-6.500" className="[stroke-dasharray:1] [stroke-dashoffset:1] transition-[stroke-dashoffset] duration-200 [:checked~*>&]:[stroke-dashoffset:0]" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">{label}</span>
    </label>
  )
}

export function Switch({ label, hideLabel, checked, onChange, disabled }: { label: string; hideLabel?: boolean; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <label className="inline-flex min-h-11 items-center gap-3 text-sm font-medium text-ink has-disabled:cursor-not-allowed has-disabled:opacity-60">
      <span className="relative inline-flex">
        <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="peer h-6 w-10 appearance-none rounded-full bg-control transition-colors duration-200 checked:bg-go-600" />
        <span aria-hidden="true" className="pointer-events-none absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out peer-checked:translate-x-4" />
      </span>
      <span className={hideLabel ? 'sr-only' : ''}>{label}</span>
    </label>
  )
}

/** A radio group drawn as one control, with a thumb that slides to the choice. */
export function Segmented<T extends string | number>({ label, options, value, onChange, tone = 'light', className }: {
  label: string
  options: readonly { value: T; label: ReactNode; title?: string }[]
  value: T
  onChange: (value: T) => void
  tone?: 'light' | 'dark'
  className?: string
}) {
  const name = useId()
  const index = Math.max(0, options.findIndex((option) => option.value === value))
  return (
    <fieldset className={cn('relative grid min-w-0 auto-cols-fr grid-flow-col rounded-lg p-1', tone === 'light' ? 'bg-hair' : 'bg-white/10', className)}>
      <legend className="sr-only">{label}</legend>
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-1 left-1 rounded-md transition-transform duration-300 ease-out', tone === 'light' ? 'bg-white shadow-[0_1px_3px_rgb(15_23_42/0.18)]' : 'bg-white')}
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((option) => (
        <label key={String(option.value)} title={option.title} className={cn(
          'relative z-1 grid min-h-9 cursor-pointer place-items-center rounded-md px-2 text-center text-sm font-medium transition-colors duration-200 pointer-coarse:min-h-10',
          'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring)',
          option.value === value ? 'text-ink' : tone === 'light' ? 'text-mute hover:text-ink' : 'text-slate-300 hover:text-white',
        )}>
          <input type="radio" name={name} className="sr-only" checked={option.value === value} onChange={() => onChange(option.value)} />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}

/** Options that need a sentence each: a radio group drawn as cards. */
export function Choices<T extends string>({ label, hideLabel, options, value, onChange, className }: {
  label: string
  hideLabel?: boolean
  options: readonly { value: T; label: ReactNode; detail?: ReactNode; aside?: ReactNode }[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className={cn('mb-1.5 text-sm font-medium text-ink', hideLabel && 'sr-only')}>{label}</legend>
      <div className={cn('grid gap-2', className)}>
        {options.map((option) => (
          <label key={option.value} className={cn(
            'flex items-start gap-3 rounded-lg border px-3.5 py-3 transition-[border-color,background-color,box-shadow] duration-150',
            'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring)',
            option.value === value ? 'border-brand-600 bg-brand-50 shadow-[inset_0_0_0_1px_var(--color-brand-600)]' : 'border-control bg-white hover:border-brand-400',
          )}>
            <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} className="mt-0.75 size-4.5 shrink-0 appearance-none rounded-full border border-control bg-white transition-[border-width,border-color] duration-200 ease-out checked:border-[5.5px] checked:border-brand-600 focus-visible:outline-none" />
            <span className="min-w-0 flex-1">
              <span className="block leading-6 font-medium text-ink">{option.label}</span>
              {option.detail && <span className="block text-sm leading-relaxed text-mute">{option.detail}</span>}
            </span>
            {option.aside && <span className="shrink-0 text-right">{option.aside}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

const chip = (on: boolean) => cn(
  'rounded-lg border px-3 text-[0.9375rem] font-medium transition-colors duration-150 min-h-10 pointer-coarse:min-h-11',
  on ? 'border-brand-600 bg-brand-600 text-white hover:bg-brand-700' : 'border-control bg-white text-body hover:border-brand-600 hover:text-brand-800',
)

/** One of several short choices: a radio group drawn as buttons. */
export function Pick<T extends string>({ label, options, value, onChange, className }: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  const name = useId()
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="mb-2 text-sm font-medium text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className={cn(chip(option.value === value), 'grid cursor-pointer place-items-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--ring)')}>
            <input type="radio" name={name} className="sr-only" checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Any number of short choices, drawn as buttons that stay pressed. */
export function Toggles({ label, hint, options, value, onChange, error, className }: {
  label: ReactNode
  hint?: ReactNode
  options: readonly Option[]
  value: readonly string[]
  onChange: (value: string[]) => void
  error?: string | null
  className?: string
}) {
  const id = useId()
  return (
    <fieldset aria-describedby={error ? id : undefined} className={cn('min-w-0', className)}>
      <legend className="mb-2 text-sm font-medium text-ink">{label}{hint && <span className="ml-2 font-normal text-mute">{hint}</span>}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = value.includes(option.value)
          return (
            <button key={option.value} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((item) => item !== option.value) : [...value, option.value])} className={chip(on)}>{option.label}</button>
          )
        })}
      </div>
      {error && <p id={id} className="mt-1.5 animate-rise text-sm text-stop-700">{error}</p>}
    </fieldset>
  )
}

/** A list of short entries typed one at a time. Enter or a comma adds one, and a pasted list is split up. */
export function TagsField({ label, hint, optional, className, value, onChange, placeholder }: Pick<Shared, 'label' | 'hint' | 'optional' | 'className'> & {
  value: readonly string[]
  onChange: (value: string[]) => void
  placeholder?: string
}) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')

  function add(raw: string) {
    const known = new Set(value.map((tag) => tag.toLowerCase()))
    const fresh = raw.split(/[,\n;]/).map((tag) => tag.trim()).filter((tag) => tag && !known.has(tag.toLowerCase()) && known.add(tag.toLowerCase()))
    if (fresh.length) onChange([...value, ...fresh])
    setText('')
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' && text.trim()) {
      event.preventDefault()
      add(text)
    } else if (event.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
  }

  return (
    <Field {...{ label, hint, optional, className }} id={id}>
      {(control) => (
        <div
          onClick={(event) => { if (event.target === event.currentTarget) input.current?.focus() }}
          className={cn(controlBase, 'flex flex-wrap items-center gap-1.5 p-[5px] has-[input:focus]:border-brand-600 has-[input:focus]:shadow-[0_0_0_3px_var(--color-brand-200)]')}
        >
          {value.map((tag) => (
            <span key={tag} className="inline-flex max-w-full animate-fade items-center rounded-md bg-brand-50 pl-2.5 text-[0.9375rem] font-medium text-brand-800">
              <span className="py-1 wrap-anywhere">{tag}</span>
              <button type="button" aria-label={`Remove ${tag}`} onClick={() => { onChange(value.filter((other) => other !== tag)); input.current?.focus() }} className="grid size-8 shrink-0 place-items-center rounded-md text-brand-700 transition-colors hover:text-stop-700 pointer-coarse:size-10"><X size={14} aria-hidden="true" /></button>
            </span>
          ))}
          <input
            {...control}
            ref={input}
            value={text}
            enterKeyHint="enter"
            placeholder={value.length ? '' : placeholder}
            onChange={(event) => (/[,;\n]/.test(event.target.value) ? add(event.target.value) : setText(event.target.value))}
            onKeyDown={onKeyDown}
            onBlur={() => add(text)}
            className="h-8 min-w-32 flex-1 bg-transparent px-[7px] text-base text-ink outline-none pointer-coarse:h-10"
          />
        </div>
      )}
    </Field>
  )
}

/** "example.com" is what people type, so the missing part is filled in for them. */
export const fullUrl = (value: string) => (value.trim() && !/^https?:\/\//i.test(value.trim()) ? `https://${value.trim()}` : value.trim())
