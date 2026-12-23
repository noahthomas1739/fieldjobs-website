import { POST_DAYS } from '@/lib/plans'
import { Action, Copy, EmailLayout, List, SITE } from './Layout'

/** For posts that end on the same day. `when` is "tomorrow" or "in 7 days". */
export function PostEndingEmail({ titles, when, date, renewable }: { titles: string[]; when: string; date: string; renewable: boolean }) {
  const one = titles.length === 1
  return (
    <EmailLayout
      preview={`${one ? 'It leaves' : 'They leave'} search on ${date}.`}
      title={one ? `Your post ends ${when}` : `${titles.length} of your posts end ${when}`}
      reason="You’re getting this because you posted a job on FieldJobs."
    >
      {one ? <Copy><strong>{titles[0]}</strong> leaves search on {date}. Everyone who applied stays in your dashboard.</Copy> : (
        <>
          <Copy>These leave search on {date}. Everyone who applied stays in your dashboard.</Copy>
          <List items={titles} />
        </>
      )}
      <Copy>
        {renewable ? `Still hiring? Renew ${one ? 'it' : 'them'} to stay up for another ${POST_DAYS} days.`
          : `Still hiring? Once ${one ? 'it has' : 'they have'} ended, you can post ${one ? 'it' : 'them'} again on a plan or as a single post.`}
      </Copy>
      <Action href={`${SITE}/employer?tab=jobs`}>{renewable ? 'Renew' : 'See'} your {one ? 'post' : 'posts'}</Action>
    </EmailLayout>
  )
}
