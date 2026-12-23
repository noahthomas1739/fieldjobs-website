import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'

/** Rises into view at the bottom of a form once there is something to save. */
export function SaveBar({ changed, saving, onUndo }: { changed: boolean; saving: boolean; onUndo: () => void }) {
  const shown = changed || saving
  return (
    <div inert={!shown} className={cn('sticky bottom-4 z-20 flex h-[4.5rem] items-center justify-between gap-4 rounded-xl border border-line bg-white pr-3 pl-5 shadow-float transition-[opacity,transform,margin] duration-300 ease-out', shown ? 'mt-4' : '-mt-[4.5rem] translate-y-3 opacity-0')}>
      <p className="text-[0.9375rem] text-mute">You have changes to save.</p>
      <div className="flex gap-2">
        <Button variant="quiet" onClick={onUndo} className="max-sm:hidden">Undo changes</Button>
        <Button type="submit" variant="accent" loading={saving}>Save</Button>
      </div>
    </div>
  )
}

/** Put on a form with a SaveBar, so the bar never covers the field being filled in. */
export const saveBarForm = '[&_:is(input,select,textarea,button)]:scroll-mt-16 [&_:is(input,select,textarea)]:scroll-mb-32'
