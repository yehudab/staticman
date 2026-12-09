'use strict'

// Minimal replacement for the unmaintained `express-github-webhook` package,
// whose dependency (`buffer-equal-constant-time`) crashes on Node >= 25
// because `buffer.SlowBuffer` was removed.

const crypto = require('crypto')

function verifySignature (secret, payload, signature) {
  const expected = Buffer.from(
    'sha1=' + crypto.createHmac('sha1', secret).update(payload).digest('hex')
  )
  const received = Buffer.from(signature)

  return expected.length === received.length &&
    crypto.timingSafeEqual(expected, received)
}

// Returns an Express middleware that handles POST requests to `path` and
// calls `handlers[event](repo, payload)` for each GitHub event received.
module.exports = ({ path, secret = '', handlers = {} }) => (req, res, next) => {
  if (req.method !== 'POST' || req.url.split('?').shift() !== path) {
    return next()
  }

  const reportError = message => res.status(400).send({ error: message })

  if (!req.headers['x-github-delivery']) {
    return reportError('No id found in the request')
  }

  const event = req.headers['x-github-event']

  if (!event) {
    return reportError('No event found in the request')
  }

  const signature = req.headers['x-hub-signature'] || ''

  if (secret && !signature) {
    return reportError('No signature found in the request')
  }

  if (!req.body) {
    return reportError('Make sure body-parser is used')
  }

  if (secret && !verifySignature(secret, JSON.stringify(req.body), signature)) {
    return reportError('Failed to verify signature')
  }

  const repo = req.body.repository && req.body.repository.name
  const handler = handlers[event]

  if (typeof handler === 'function') {
    Promise.resolve()
      .then(() => handler(repo, req.body))
      .catch(err => console.error('Webhook handler error:', err))
  }

  res.status(200).send({ success: true })
}
