const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  CADENCE_IDS,
  cadences,
  emailSchedule,
  firstName,
  greetingFor,
  pickCadenceId,
  applyLeadPlaceholders,
  getTemplate,
} = require('./outreach-employer-templates');

const leadA = {
  id: '11111111-1111-1111-1111-111111111111',
  company_name: 'Acme Outage Services',
  company_domain: 'acme.test',
  contact_name: 'Sarah Mills',
  contact_email: 'sarah@acme.test',
  industry: 'nuclear',
};

test('every cadence has five emails and the same schedule', () => {
  assert.deepEqual(emailSchedule, { 1: 0, 2: 3, 3: 7, 4: 14, 5: 21 });
  for (const id of CADENCE_IDS) {
    const templates = cadences[id].templates;
    assert.equal(Object.keys(templates).length, 5, id);
    for (const step of [1, 2, 3, 4, 5]) {
      assert.ok(templates[step].subject, `${id} ${step} subject`);
      assert.ok(templates[step].body.includes('field-jobs.co/employers'), `${id} ${step} CTA`);
    }
  }
});

test('new cadences do not claim an unverified candidate count', () => {
  const copy = CADENCE_IDS.flatMap((id) =>
    [1, 2, 3, 4, 5].map((step) => cadences[id].templates[step].body),
  ).join('\n');
  assert.equal(/4,000|4000/.test(copy), false);
});

test('greeting uses a first name when it looks like a person', () => {
  assert.equal(firstName(leadA), 'Sarah');
  assert.equal(greetingFor(leadA), 'Hi Sarah,');
  assert.equal(greetingFor({}), 'Hello,');
  assert.equal(firstName({ contact_name: 'info@acme.test' }), '');
});

test('placeholders fill company, industry, and greeting', () => {
  const text = applyLeadPlaceholders('{greeting}\n{company} / {industry} / {contact_name}', leadA);
  assert.match(text, /^Hi Sarah,/);
  assert.match(text, /Acme Outage Services \/ nuclear \/ Sarah/);
});

test('OUTREACH_CADENCE pins a cadence; rotate is stable per lead', () => {
  const previous = process.env.OUTREACH_CADENCE;
  try {
    process.env.OUTREACH_CADENCE = 'josh_braun';
    assert.equal(pickCadenceId(leadA), 'josh_braun');
    assert.equal(getTemplate(1, leadA).cadenceId, 'josh_braun');
    assert.match(getTemplate(1, leadA).subject, /Quick question/);

    process.env.OUTREACH_CADENCE = 'rotate';
    const first = pickCadenceId(leadA);
    const second = pickCadenceId(leadA);
    assert.equal(first, second);
    assert.ok(CADENCE_IDS.includes(first));
    const other = pickCadenceId({ ...leadA, id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' });
    assert.ok(CADENCE_IDS.includes(other));
  } finally {
    if (previous === undefined) delete process.env.OUTREACH_CADENCE;
    else process.env.OUTREACH_CADENCE = previous;
  }
});

test('unknown OUTREACH_CADENCE falls back to rotate', () => {
  const previous = process.env.OUTREACH_CADENCE;
  try {
    process.env.OUTREACH_CADENCE = 'not-a-real-cadence';
    assert.ok(CADENCE_IDS.includes(pickCadenceId(leadA)));
  } finally {
    if (previous === undefined) delete process.env.OUTREACH_CADENCE;
    else process.env.OUTREACH_CADENCE = previous;
  }
});
