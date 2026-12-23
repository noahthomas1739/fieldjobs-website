'use client'

import * as RadixMenu from '@radix-ui/react-dropdown-menu'
import type { ComponentProps } from 'react'
import { cn } from './cn'

export const Menu = RadixMenu.Root
export const MenuTrigger = RadixMenu.Trigger

export function MenuContent({ children, ...props }: ComponentProps<typeof RadixMenu.Content>) {
  return (
    <RadixMenu.Portal>
      <RadixMenu.Content sideOffset={6} align="end" collisionPadding={12} className="overlay-pop z-50 min-w-52 rounded-xl border border-line bg-white p-1.5 shadow-float" {...props}>
        {children}
      </RadixMenu.Content>
    </RadixMenu.Portal>
  )
}

export function MenuItem({ danger, className, ...props }: ComponentProps<typeof RadixMenu.Item> & { danger?: boolean }) {
  return <RadixMenu.Item className={cn(
    'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[0.9375rem] outline-none select-none data-disabled:cursor-not-allowed data-disabled:opacity-50 pointer-coarse:min-h-11 [&_svg]:size-4 [&_svg]:shrink-0',
    danger ? 'text-stop-700 data-highlighted:bg-stop-50' : 'text-ink data-highlighted:bg-brand-50 [&_svg]:text-mute data-highlighted:[&_svg]:text-brand-700',
    className,
  )} {...props} />
}

export function MenuSeparator() {
  return <RadixMenu.Separator className="mx-2.5 my-1.5 h-px bg-line" />
}
