import { deleteJob } from '@/lib/jobs'

export async function DELETE(request, { params }) {
  const { id } = await params
  return deleteJob(id)
}
