'use client'

import { LogOut, type LucideIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { AccountButton } from '@/components/AccountButton'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/Menu'

export function AccountMenu({ open, onOpenChange, initial, email, items, onLogOut }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initial: string
  email?: string
  items: readonly { href: string; label: string; Icon: LucideIcon }[]
  onLogOut: () => void
}) {
  const router = useRouter()
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      <MenuTrigger asChild><AccountButton initial={initial} /></MenuTrigger>
      <MenuContent>
        <p className="px-2.5 pt-1.5 pb-2 text-sm text-mute wrap-anywhere">{email}</p>
        {items.map(({ href, label, Icon }) => <MenuItem key={href} onSelect={() => router.push(href)}><Icon aria-hidden="true" />{label}</MenuItem>)}
        <MenuSeparator />
        <MenuItem onSelect={onLogOut}><LogOut aria-hidden="true" />Log out</MenuItem>
      </MenuContent>
    </Menu>
  )
}
