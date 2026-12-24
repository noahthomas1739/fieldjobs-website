'use client'

import { FileText, Upload } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/components/ui/cn'
import { errorText, request } from '@/lib/http'

const RESUME_TYPES = '.pdf,.doc,.docx'
const MAX_RESUME_MB = 5

/** Explains a problem with a chosen file, or returns null when it is fine to send. */
function resumeProblem(file: File) {
  if (!/\.(pdf|docx?)$/i.test(file.name)) return 'Choose a PDF or Word file.'
  if (file.size > MAX_RESUME_MB * 1024 * 1024) return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_RESUME_MB} MB.`
  return null
}

/** Picks a résumé from the device and stores it. Render `input` once, anywhere. */
export function useResumeUpload(userId: string, onUploaded: (url: string) => void) {
  const field = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')

  async function upload(file: File | undefined) {
    if (!file || uploading) return
    const problem = resumeProblem(file)
    setError(problem ?? '')
    if (problem) return
    setUploading(true)
    try {
      const body = new FormData()
      body.append('resume', file)
      body.append('userId', userId)
      const data = await request<{ resumeUrl: string }>('/api/upload-resume', { body })
      setName(file.name)
      onUploaded(data.resumeUrl)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setUploading(false)
      if (field.current) field.current.value = ''
    }
  }

  return {
    upload, uploading, error, name,
    choose: () => field.current?.click(),
    input: <input ref={field} type="file" accept={RESUME_TYPES} hidden onChange={(event) => void upload(event.target.files?.[0])} />,
  }
}

/** Shows the résumé on file and takes a new one by click or drop. */
export function ResumeField({ userId, url, onUploaded, className }: {
  userId: string
  url: string | null | undefined
  onUploaded: (url: string) => void
  className?: string
}) {
  const { upload, uploading, error, name, choose, input } = useResumeUpload(userId, onUploaded)
  const [over, setOver] = useState(false)

  const dropProps = {
    onDragOver: (event: DragEvent) => { event.preventDefault(); setOver(true) },
    onDragLeave: () => setOver(false),
    onDrop: (event: DragEvent) => { event.preventDefault(); setOver(false); void upload(event.dataTransfer.files[0]) },
  }

  return (
    <div className={cn('@container', className)}>
      <div {...dropProps} className={cn(
        'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 rounded-lg border px-4 py-3.5 transition-colors duration-150 @min-[22rem]:grid-cols-[auto_minmax(0,1fr)_auto]',
        over ? 'border-brand-600 bg-brand-50' : url ? 'border-line bg-white' : 'border-dashed border-control bg-paper',
      )}>
        <span aria-hidden="true" className={cn('grid size-10 shrink-0 place-items-center rounded-lg @max-[22rem]:self-start', url ? 'bg-go-50 text-go-700' : 'bg-hair text-mute')}>
          {url ? <FileText size={19} /> : <Upload size={19} />}
        </span>
        <div className="min-w-0">
          <p aria-live="polite" className="font-medium text-ink wrap-anywhere">{uploading ? 'Uploading…' : name || (url ? 'Résumé on file' : 'No résumé yet')}</p>
          <p className="text-sm text-mute">{url ? 'Employers get this with each application.' : `PDF or Word, up to ${MAX_RESUME_MB} MB. Drop it here or choose a file.`}</p>
        </div>
        <Button variant="outline" size="sm" loading={uploading} onClick={choose} className="justify-self-start @max-[22rem]:col-start-2">{url ? 'Replace' : 'Choose file'}</Button>
        {input}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-stop-700">{error}</p>}
    </div>
  )
}
