'use strict'

// Minimal Akismet client on top of the built-in fetch, replacing the `akismet`
// package (which depends on the deprecated `request` and used plain HTTP).
// API docs: https://akismet.com/developers/detailed-docs/comment-check/

const ENDPOINT = 'https://rest.akismet.com/1.1/comment-check'
const USER_AGENT = 'Staticman | Akismet/3.1'
const TIMEOUT_MS = 10000

// Resolves to `true` if Akismet flags the comment as spam, `false` otherwise.
// `params` holds the comment fields (user_ip, user_agent, comment_content, ...).
// Rejects on network errors, non-2xx responses and invalid API keys.
async function checkComment ({ apiKey, blog }, params) {
  const body = new URLSearchParams()

  for (const [key, value] of Object.entries({ api_key: apiKey, blog, ...params })) {
    if (value !== undefined && value !== null) {
      body.append(key, String(value))
    }
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded; charset=utf-8',
      'user-agent': USER_AGENT
    },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS)
  })
  const text = (await res.text()).trim()

  if (res.ok && text === 'true') return true
  if (res.ok && text === 'false') return false

  // e.g. 'invalid' for a wrong API key; Akismet explains in this header
  const help = res.headers.get('x-akismet-debug-help')

  throw new Error(`Akismet comment-check failed (HTTP ${res.status}): ${help || text.slice(0, 200)}`)
}

module.exports = { checkComment }
