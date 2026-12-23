/** Where an application stands. The same four stages, named for each side of the desk. */
export type StageId = 'submitted' | 'shortlisted' | 'interviewed' | 'rejected'

export const STAGES: readonly { value: StageId; label: string; seeker: string; tone: 'brand' | 'go' | 'neutral' | 'accent' }[] = [
  { value: 'submitted', label: 'New', seeker: 'Under review', tone: 'accent' },
  { value: 'shortlisted', label: 'Shortlist', seeker: 'Shortlisted', tone: 'brand' },
  { value: 'interviewed', label: 'Interview', seeker: 'Interview', tone: 'go' },
  { value: 'rejected', label: 'Pass', seeker: 'Not selected', tone: 'neutral' },
]

/** Applications arrive as "pending" and are "submitted" once touched. Both mean new. */
export function stageOf(status: string | null | undefined): StageId {
  return STAGES.some(({ value }) => value === status) ? (status as StageId) : 'submitted'
}

export const stage = (status: string | null | undefined) => STAGES.find(({ value }) => value === stageOf(status))!
