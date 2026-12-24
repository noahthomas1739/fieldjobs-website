/**
 * Employer cold-outreach copy + cadence (used by email-outreach.js).
 *
 * Placeholders: {greeting} {company} {industry} {contact_name}
 * UTM link must match EMPLOYERS_UTM below (used for HTML linkification + CTA).
 *
 * Cadences (OUTREACH_CADENCE):
 *   rotate         Hash the lead onto one cadence (default).
 *   current        Original five-email marketplace pitch.
 *   josh_braun     Short questions, one ask, no feature dump.
 *   pas            Problem → agitate → solve.
 *   trigger_event  New-hire / outage-season staffing trigger.
 *
 * Does not send mail. Does not change unsubscribe, bounce, or skip rules.
 */

const config = require('./config');
const linkBase = config.email.linkBase.replace(/\/$/, '');

const EMPLOYERS_UTM =
  `${linkBase}/employers?utm_source=email&utm_medium=outreach&utm_campaign=cold_email`;

const CADENCE_IDS = ['current', 'josh_braun', 'pas', 'trigger_event'];

const cadences = {
  current: {
    label: 'Marketplace pitch (original)',
    templates: {
      1: {
        subject: 'Traveling workers ready for {industry} projects',
        body: `{greeting}

Field-Jobs connects employers with skilled workers who actively want to travel for project-based work.

The board already has live traveling roles next to people looking for road work, so a new post sits in an active feed rather than an empty one.

May I ask how long it typically takes {company} to fill a traveling role?

When you have a moment: ${EMPLOYERS_UTM}`,
      },
      2: {
        subject: 'Your first job post is free',
        body: `{greeting}

A straightforward offer: your first job post on Field-Jobs is free for 90 days. No credit card.

You reach people who want traveling work, alongside other employers’ live listings. If the quality fits your bar, keep posting; if not, you are not out anything.

Post at no cost: ${EMPLOYERS_UTM}`,
      },
      3: {
        subject: 'Skip the "will you travel?" conversation',
        body: `{greeting}

On general job boards, a lot of screening time goes to candidates who are not serious about travel or per-diem work.

On Field-Jobs, candidates opt in for road work. The site also carries live roles from other employers, so workers see an active marketplace—not an empty feed.

See employer tools here: ${EMPLOYERS_UTM}`,
      },
      4: {
        subject: 'Time-to-fill is killing margins',
        body: `{greeting}

Every day a traveling role sits open carries cost:
• Billable hours
• Client relationships
• Margin

Faster fills help across the board. Field-Jobs already has people looking for road work and live job posts—adding your role builds on that momentum.

Post your first job free for 90 days: ${EMPLOYERS_UTM}`,
      },
      5: {
        subject: 'Closing the loop',
        body: `{greeting}

This is my last note in this series: traveling-focused candidates, live listings on the platform, and your first post is still free for 90 days—no obligation.

If timing was not right before, you can pick it up anytime here: ${EMPLOYERS_UTM}`,
      },
    },
  },

  josh_braun: {
    label: 'Josh Braun (curiosity / one question)',
    templates: {
      1: {
        subject: 'Quick question, {company}',
        body: `{greeting}

How does {company} usually fill traveling {industry} seats when a job fires up?

Asking because I run Field-Jobs, a board where people already want the road work.

${EMPLOYERS_UTM}`,
      },
      2: {
        subject: 'Is the “will you travel?” screen still the slow part?',
        body: `{greeting}

Last note was about how {company} staffs traveling {industry} roles.

If the drag is candidates who look right on paper and then won’t travel, that’s the problem we built for. People on Field-Jobs opt in for road work before they apply.

Worth 20 seconds? ${EMPLOYERS_UTM}`,
      },
      3: {
        subject: '90 days, no card',
        body: `{greeting}

If you ever want to try it: first post is free for 90 days. No credit card. It sits next to other live traveling jobs, not on an empty board.

Only useful if you’re actually hiring. If not, ignore this.

${EMPLOYERS_UTM}`,
      },
      4: {
        subject: 'Who owns traveling hires at {company}?',
        body: `{greeting}

I may have the wrong person.

If someone else at {company} owns traveling {industry} staffing, who should I ask instead?

If that’s you and the timing is off, a one-word “later” is enough.

${EMPLOYERS_UTM}`,
      },
      5: {
        subject: 'I’ll close the file',
        body: `{greeting}

I’ll stop here so I’m not another vendor in the inbox.

If a traveling seat opens, the first post is still free for 90 days: ${EMPLOYERS_UTM}

Noah`,
      },
    },
  },

  pas: {
    label: 'Problem–agitate–solve',
    templates: {
      1: {
        subject: 'The traveling {industry} seat is still open',
        body: `{greeting}

A traveling {industry} role that sits open doesn’t just sit. Overtime covers it, a less-qualified body covers it, or the job slips.

That’s the problem. Next note is what it costs, then a way to try Field-Jobs without a budget fight.

${EMPLOYERS_UTM}`,
      },
      2: {
        subject: 'What an empty seat actually costs',
        body: `{greeting}

Every extra week to fill a traveling role usually shows up as:
• Overtime on the people you already have
• A delayed start or a thinner crew
• Another round of “will you travel?” screens

If {company} already has a bench that shows up, this isn’t for you.

${EMPLOYERS_UTM}`,
      },
      3: {
        subject: 'People who already want the road',
        body: `{greeting}

Field-Jobs is a board for people who opted in for traveling and site work—welders, linemen, millwrights, HP techs, field engineers.

Your first post is free for 90 days. No card. It goes up next to other live traveling jobs.

That’s the whole offer: ${EMPLOYERS_UTM}`,
      },
      4: {
        subject: '{company} doesn’t have to change vendors',
        body: `{greeting}

This isn’t a request to rip out Indeed or your recruiter. It’s one traveling {industry} post, 90 days, $0, so you can see who actually applies.

If the applicants are wrong, you walk.

${EMPLOYERS_UTM}`,
      },
      5: {
        subject: 'Last note on the empty seat',
        body: `{greeting}

I’ll leave this here: traveling {industry} seats stay expensive while they’re empty, and the first Field-Jobs post is still free for 90 days.

If the timing is wrong, no need to reply.

${EMPLOYERS_UTM}`,
      },
    },
  },

  trigger_event: {
    label: 'Trigger event (new hire / outage season)',
    templates: {
      1: {
        subject: 'When someone new owns staffing at {company}',
        body: `{greeting}

When a new superintendent, HR lead, or project manager inherits traveling {industry} work, they usually rebuild the bench in the first 90 days.

If that’s happening at {company}—or outage/turnaround season is about to—Field-Jobs is a board of people who already want the road.

Worth a look? ${EMPLOYERS_UTM}`,
      },
      2: {
        subject: 'Outage season doesn’t wait on a requisition',
        body: `{greeting}

Traveling {industry} work tends to cluster: outages, shutdowns, data-center go-lives, storm restoration. The requisition often opens after the need is already real.

A post that can go up the same day—first one free for 90 days, no card—is the whole point.

${EMPLOYERS_UTM}`,
      },
      3: {
        subject: 'A new hire’s first traveling req',
        body: `{greeting}

If someone new at {company} just picked up traveling hires, their first req is a bad time to find out the board is full of people who won’t leave town.

Field-Jobs only lists people who opted in for travel and per diem. First post is free for 90 days.

${EMPLOYERS_UTM}`,
      },
      4: {
        subject: 'Other crews are already posting traveling work',
        body: `{greeting}

Employers already have live traveling welder, lineman, millwright, and HP-tech jobs on Field-Jobs. A new {company} post sits in that feed, not on an empty page.

No headcount claims—just what’s on the board today: ${EMPLOYERS_UTM}`,
      },
      5: {
        subject: 'If the season already started',
        body: `{greeting}

Last note. If {company} is already staffing traveling {industry} work this cycle, the first post is still free for 90 days.

If the bench is full, I’ll leave you alone.

${EMPLOYERS_UTM}`,
      },
    },
  },
};

/** Days after email 1 for each step (see email-outreach.js follow-up logic). */
const emailSchedule = {
  1: 0,
  2: 3,
  3: 7,
  4: 14,
  5: 21,
};

function firstName(lead) {
  const name = String(lead?.contact_name || '').trim();
  if (!name) return '';
  const first = name.split(/\s+/)[0];
  if (!/^[A-Za-z][A-Za-z.'-]{1,30}$/.test(first)) return '';
  return first;
}

function greetingFor(lead) {
  const first = firstName(lead);
  return first ? `Hi ${first},` : 'Hello,';
}

function hashCadenceIndex(key, modulo) {
  let hash = 0;
  const text = String(key || '');
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return modulo ? hash % modulo : 0;
}

function pinnedCadenceId() {
  const raw = String(process.env.OUTREACH_CADENCE || 'rotate').trim().toLowerCase();
  if (raw === 'rotate' || raw === '') return null;
  return CADENCE_IDS.includes(raw) ? raw : null;
}

function pickCadenceId(lead) {
  const pinned = pinnedCadenceId();
  if (pinned) return pinned;
  const key = lead?.id || lead?.company_domain || lead?.contact_email || '';
  return CADENCE_IDS[hashCadenceIndex(key, CADENCE_IDS.length)];
}

function applyLeadPlaceholders(text, lead) {
  const company = lead?.company_name || 'your team';
  const industry = lead?.industry || 'your';
  const contact = firstName(lead) || 'there';
  return String(text)
    .replace(/{greeting}/g, greetingFor(lead))
    .replace(/{contact_name}/g, contact)
    .replace(/{company}/g, company)
    .replace(/{industry}/g, industry);
}

function getTemplate(emailNumber, lead) {
  const cadenceId = pickCadenceId(lead);
  const template = cadences[cadenceId].templates[emailNumber];
  if (!template) return null;
  return {
    cadenceId,
    subject: template.subject,
    body: template.body,
  };
}

// Default export stays the original cadence so older callers keep working.
const emailTemplates = cadences.current.templates;

module.exports = {
  EMPLOYERS_UTM,
  CADENCE_IDS,
  cadences,
  emailTemplates,
  emailSchedule,
  firstName,
  greetingFor,
  pickCadenceId,
  applyLeadPlaceholders,
  getTemplate,
};
