const { test } = require('node:test');
const assert = require('node:assert/strict');

function prefersMarkdown(accept) {
  if (!accept) return false
  const markdown = accept.indexOf('text/markdown')
  if (markdown < 0) return false
  const html = accept.indexOf('text/html')
  return html < 0 || markdown < html
}

test('prefers markdown only when it outranks HTML', () => {
  assert.equal(prefersMarkdown(null), false)
  assert.equal(prefersMarkdown('text/html,application/xhtml+xml'), false)
  assert.equal(prefersMarkdown('text/markdown'), true)
  assert.equal(prefersMarkdown('text/markdown, text/html'), true)
  assert.equal(prefersMarkdown('text/html, text/markdown'), false)
})
