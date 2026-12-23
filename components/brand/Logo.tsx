import Image from 'next/image'
import { cn } from '@/components/ui/cn'

/** For dark surfaces. Decorative: give the surrounding link or heading its accessible name. */
export function Logo({ priority, className }: { priority?: boolean; className?: string }) {
  return <Image src="/fieldjobs-logo.svg" alt="" width={200} height={50} priority={priority} className={cn('h-10 w-auto', className)} />
}
