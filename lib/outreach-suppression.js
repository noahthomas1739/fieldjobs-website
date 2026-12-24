const crypto = require('crypto');

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function unsubscribeSecret() {
  return process.env.OUTREACH_UNSUBSCRIBE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}

function signLeadId(leadId, secret = unsubscribeSecret()) {
  if (!leadId || !secret) return null;
  const sig = crypto.createHmac('sha256', secret).update(String(leadId)).digest('base64url');
  return `${leadId}.${sig}`;
}

function leadIdFromToken(token, secret = unsubscribeSecret()) {
  if (!token || !secret || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const leadId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!UUID_RE.test(leadId) || !sig) return null;
  const expected = crypto.createHmac('sha256', secret).update(leadId).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  return leadId;
}

function isSuppressed(lead) {
  if (!lead) return true;
  if (lead.unsubscribed === true) return true;
  if (lead.bounced === true) return true;
  if (lead.replied === true) return true;
  if (lead.clicked === true) return true;
  const status = String(lead.status || '').toLowerCase();
  return status === 'unsubscribed' || status === 'bounced' || status === 'converted';
}

function extractEmail(value) {
  if (!value) return '';
  const raw = Array.isArray(value) ? value[0] : value;
  const text = String(raw);
  const angle = text.match(/<([^>]+)>/);
  return (angle ? angle[1] : text).trim().toLowerCase();
}

function recipientEmails(data) {
  const list = [];
  const push = (value) => {
    if (!value) return;
    if (Array.isArray(value)) value.forEach(push);
    else {
      const email = extractEmail(value);
      if (email.includes('@')) list.push(email);
    }
  };
  push(data && data.to);
  return list;
}

function webhookAction(event) {
  const type = event && event.type;
  const data = (event && event.data) || {};
  if (type === 'email.bounced') {
    const bounceType = String((data.bounce && data.bounce.type) || '').toLowerCase();
    if (bounceType === 'temporary') return null;
    return { kind: 'bounce', emails: recipientEmails(data) };
  }
  if (type === 'email.complained' || type === 'email.suppressed' || type === 'suppression.added') {
    const emails = recipientEmails(data);
    const single = extractEmail(data.email || data.recipient);
    if (single.includes('@')) emails.push(single);
    return { kind: type === 'email.complained' ? 'complaint' : 'bounce', emails };
  }
  if (type === 'email.received') {
    const from = extractEmail(data.from);
    if (!from.includes('@')) return null;
    return { kind: 'reply', emails: [from] };
  }
  return null;
}

function verifyResendSignature(payload, headers, secret) {
  if (!secret || !payload || !headers) return false;
  const id = headers.id;
  const timestamp = headers.timestamp;
  const signatureHeader = headers.signature;
  if (!id || !timestamp || !signatureHeader) return false;
  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 60 * 5) return false;

  const rawSecret = secret.startsWith('whsec_') ? secret.slice(6) : secret;
  let key;
  try {
    key = Buffer.from(rawSecret, 'base64');
  } catch {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', key)
    .update(`${id}.${timestamp}.${payload}`)
    .digest('base64');

  return String(signatureHeader)
    .split(' ')
    .map((part) => part.replace(/^v1,/, ''))
    .some((sig) => {
      const a = Buffer.from(sig);
      const b = Buffer.from(expected);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
}

module.exports = {
  unsubscribeSecret,
  signLeadId,
  leadIdFromToken,
  isSuppressed,
  extractEmail,
  webhookAction,
  verifyResendSignature,
};
