import { cn } from '@/components/ui/cn'
import { stageOf, STAGES } from '@/lib/stages'

/** The steps an employer can move someone through. Not being selected ends it, so it isn't one of them. */
export const steps = STAGES.filter(({ value }) => value !== 'rejected')

/** How far an application has got. It turns orange once an employer has moved it forward. */
export function Track({ status, className }: { status: string | null; className?: string }) {
  const at = steps.findIndex(({ value }) => value === stageOf(status))
  return (
    <ol aria-label="Progress" className={cn('grid grid-cols-3 gap-1.5', className)}>
      {steps.map(({ value, seeker }, index) => (
        <li key={value} aria-current={index === at ? 'step' : undefined}>
          <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-line">
            <span className={cn('block h-full origin-left rounded-full transition-transform duration-500 ease-out', at > 0 ? 'bg-accent-500' : 'bg-brand-600', index > at && 'scale-x-0')} style={{ transitionDelay: `${index * 90}ms` }} />
          </span>
          <span className={cn('type-label mt-1.5 block text-sm', index === at ? 'font-semibold text-ink' : 'text-mute')}>{seeker}</span>
        </li>
      ))}
    </ol>
  )
}
