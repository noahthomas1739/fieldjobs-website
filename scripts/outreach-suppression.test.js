const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const {
  signLeadId,
  leadIdFromToken,
  isSuppressed,
  webhookAction,
  verifyResendSignature,
} = require('../lib/outreach-suppression');
const { probeHunter, probeSnov } = require('./finder-health');

const LEAD_ID = '11111111-1111-4111-8111-111111111111';

describe('outreach suppression', () => {
  it('signs and verifies an unsubscribe token', () => {
    const token = signLeadId(LEAD_ID, 'test-secret');
    assert.equal(leadIdFromToken(token, 'test-secret'), LEAD_ID);
    assert.equal(leadIdFromToken(token, 'other-secret'), null);
    assert.equal(leadIdFromToken('not-a-token', 'test-secret'), null);
  });

  it('suppresses unsubscribed, bounced, replied, and clicked leads', () => {
    assert.equal(isSuppressed({ status: 'active' }), false);
    assert.equal(isSuppressed({ status: 'active', unsubscribed: true }), true);
    assert.equal(isSuppressed({ status: 'active', bounced: true }), true);
    assert.equal(isSuppressed({ status: 'active', replied: true }), true);
    assert.equal(isSuppressed({ status: 'active', clicked: true }), true);
    assert.equal(isSuppressed({ status: 'unsubscribed' }), true);
  });

  it('maps bounce, complaint, and reply events', () => {
    assert.deepEqual(
      webhookAction({
        type: 'email.bounced',
        data: { to: ['Pat@Example.com'], bounce: { type: 'Permanent' } },
      }),
      { kind: 'bounce', emails: ['pat@example.com'] }
    );
    assert.equal(
      webhookAction({
        type: 'email.bounced',
        data: { to: ['pat@example.com'], bounce: { type: 'Temporary' } },
      }),
      null
    );
    assert.deepEqual(
      webhookAction({ type: 'email.complained', data: { to: ['pat@example.com'] } }),
      { kind: 'complaint', emails: ['pat@example.com'] }
    );
    assert.deepEqual(
      webhookAction({ type: 'email.received', data: { from: 'Pat <pat@example.com>' } }),
      { kind: 'reply', emails: ['pat@example.com'] }
    );
  });

  it('verifies a Resend webhook signature and rejects a bad one', () => {
    const secret = 'whsec_' + Buffer.from('super-secret-key').toString('base64');
    const payload = '{"type":"email.bounced"}';
    const id = 'msg_123';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const key = Buffer.from(secret.slice(6), 'base64');
    const signature = crypto.createHmac('sha256', key).update(`${id}.${timestamp}.${payload}`).digest('base64');
    assert.equal(
      verifyResendSignature(payload, { id, timestamp, signature: `v1,${signature}` }, secret),
      true
    );
    assert.equal(
      verifyResendSignature(payload, { id, timestamp, signature: 'v1,aaaa' }, secret),
      false
    );
  });
});

describe('finder health probes', () => {
  it('fails Hunter when no searches remain', async () => {
    const result = await probeHunter('key', async () => ({
      status: 200,
      ok: true,
      json: async () => ({ data: { requests: { searches: { remaining: 0, available: 25, used: 25 } } } }),
    }));
    assert.equal(result.ok, false);
    assert.match(result.issue, /Hunter quota exhausted/);
  });

  it('fails Snov when the token request fails', async () => {
    const result = await probeSnov('id', 'secret', async () => ({
      status: 401,
      ok: false,
      json: async () => ({}),
    }));
    assert.equal(result.ok, false);
    assert.match(result.issue, /Snov auth failed/);
  });
});
