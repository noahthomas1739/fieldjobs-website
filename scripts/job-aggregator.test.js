const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  classifyCraft,
  isRelevantAggregatedJob,
  isGulfSoutheastLocation,
  formatAdzunaLocation,
  getSearchPlan,
  clip,
  normalizeEmploymentType,
  parseRemoteOKPayload,
  isJSearchQuota,
} = require('./job-aggregator');
const config = require('./config');

describe('craft classification', () => {
  it('tags millwright, pipe, boilermaker, CWI, and industrial electrician titles', () => {
    assert.equal(classifyCraft('Traveling Millwright — Shutdown'), 'millwright');
    assert.equal(classifyCraft('6G Pipe Welder'), 'pipe');
    assert.equal(classifyCraft('Pipefitter Helper'), 'pipe');
    assert.equal(classifyCraft('Boilermaker Welder'), 'boilermaker');
    assert.equal(classifyCraft('AWS CWI — Outage'), 'cwi');
    assert.equal(classifyCraft('Industrial Electrician'), 'electrician');
  });

  it('rejects engineer and A&P listings', () => {
    assert.equal(isRelevantAggregatedJob({ title: 'Structural Engineer', description: 'civic design' }), false);
    assert.equal(isRelevantAggregatedJob({ title: 'Aircraft Maintenance Technician', description: 'A&P' }), false);
    assert.equal(isRelevantAggregatedJob({ title: 'Welding Engineer', description: 'CWI preferred' }), false);
    assert.equal(isRelevantAggregatedJob({ title: 'Industrial Millwright', description: 'petrochem' }), true);
  });
});

describe('Gulf / Southeast geo', () => {
  it('accepts TX–GA corridor states and abbreviations', () => {
    assert.equal(isGulfSoutheastLocation('Houston, Texas', 'Texas'), true);
    assert.equal(isGulfSoutheastLocation('Baton Rouge, LA'), true);
    assert.equal(isGulfSoutheastLocation('Savannah, Georgia'), true);
    assert.equal(isGulfSoutheastLocation('San Diego, California'), false);
  });

  it('prefers city + state from Adzuna area arrays', () => {
    assert.equal(
      formatAdzunaLocation({
        location: { area: ['US', 'Texas', 'Harris County', 'Houston'], display_name: 'Houston, Harris County' },
      }, 'Texas'),
      'Houston, Texas'
    );
  });
});

describe('search plan', () => {
  it('daily rotation is 4 queries (2 crafts × 2 states)', () => {
    const plan = getSearchPlan({ all: false, now: Date.parse('2026-12-29T12:00:00Z') });
    assert.equal(plan.length, 4);
    for (const row of plan) {
      assert.ok(config.jobAggregator.locations.includes(row.location));
      assert.ok(config.jobAggregator.crafts.some((craft) => craft.key === row.craft.key));
    }
  });

  it('covers every craft keyword in every Gulf/SE state on --all', () => {
    const plan = getSearchPlan({ all: true });
    const expected = config.jobAggregator.crafts.reduce((n, craft) => n + craft.keywords.length, 0)
      * config.jobAggregator.locations.length;
    assert.equal(plan.length, expected);
    assert.ok(plan.some((row) => row.keyword === 'pipefitter' && row.location === 'Texas'));
    assert.ok(plan.some((row) => row.keyword === 'pipe welder' && row.location === 'Louisiana'));
    assert.ok(plan.some((row) => row.keyword === '6G welder' && row.location === 'Texas'));
    assert.ok(plan.some((row) => row.keyword === 'CWI' && row.location === 'Georgia'));
  });
});

describe('varchar-safe fields', () => {
  it('clips by unicode code point so varchar(n) cannot overflow', () => {
    assert.equal(clip('A'.repeat(120), 100).length, 100);
    assert.equal(clip('  millwright  ', 50), 'millwright');
    assert.equal(clip(undefined, 10), '');
  });

  it('normalizes JSearch employment types that used to overflow varchar(50)', () => {
    assert.equal(normalizeEmploymentType('FULLTIME'), 'full_time');
    assert.equal(normalizeEmploymentType(['FULLTIME', 'CONTRACTOR']), 'fulltime_contractor');
    assert.ok(normalizeEmploymentType('x'.repeat(200)).length <= 100);
  });
});

describe('Remote OK payload', () => {
  it('skips the legal notice item and keeps job rows', () => {
    const rows = parseRemoteOKPayload([
      { legal: 'API Terms of Service: Please link back' },
      { id: 1, position: 'Remote Millwright', company: 'Acme', url: 'https://remoteok.com/l/1' },
      { id: 2 },
    ]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].position, 'Remote Millwright');
  });
});

describe('JSearch quota', () => {
  it('stops on 429 and RapidAPI quota messages', () => {
    assert.equal(isJSearchQuota(429, {}), true);
    assert.equal(isJSearchQuota(200, { message: 'You have exceeded the MONTHLY quota' }), true);
    assert.equal(isJSearchQuota(200, { data: [] }), false);
  });
});

