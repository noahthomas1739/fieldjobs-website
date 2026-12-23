/**
 * Job seeker marketing / digest email (separate from employer cold outreach).
 * Edit copy here; preview: node scripts/job-seeker-digest.js --dry-run --limit 1
 */

const { renderEmail, paragraph, button } = require('../lib/email-layout');

const DIGEST_UTM =
  'https://field-job.com?utm_source=email&utm_medium=job_seeker_digest&utm_campaign=weekly';

function subjectLine() {
  return 'New traveling & field roles on Field-Jobs';
}

/**
 * Wrapped in the shared FieldJobs email layout (lib/email-layout.js).
 * Pass `unsubscribeUrl` to add an unsubscribe link to the footer.
 */
function buildDigestHtml({ firstName, activeJobsCount, listingUrl, unsubscribeUrl }) {
  const name = firstName && firstName.trim() ? firstName.trim() : 'there';
  return renderEmail({
    pageTitle: subjectLine(),
    preheader: `There are ${activeJobsCount} active roles on Field-Jobs right now.`,
    content: [
      paragraph(`Hi ${escapeHtml(name)},`),
      paragraph(`There are <strong>${activeJobsCount}</strong> active roles on Field-Jobs right now—many employers need people who want <strong>traveling or project-based field work</strong>.`),
      paragraph('Browse what’s new and set alerts for your trade and region.'),
      button(listingUrl, 'See open roles →'),
    ].join('\n              '),
    reason: `You’re receiving this because you have a job seeker profile on Field-Jobs. <a class="t-faint" href="https://field-job.com/privacy" style="color:#94a3b8;text-decoration:underline;">Privacy</a>`,
    unsubscribeUrl,
  });
}

function buildDigestText({ firstName, activeJobsCount, listingUrl }) {
  const name = firstName && firstName.trim() ? firstName.trim() : 'there';
  return `Hi ${name},

There are ${activeJobsCount} active roles on Field-Jobs right now—many employers need people who want traveling or project-based field work.

Browse open roles: ${listingUrl}

You’re receiving this because you have a job seeker profile on Field-Jobs.
Privacy: https://field-job.com/privacy
Questions: noah.thomas@field-jobs.co
`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = {
  DIGEST_UTM,
  subjectLine,
  buildDigestHtml,
  buildDigestText,
};
