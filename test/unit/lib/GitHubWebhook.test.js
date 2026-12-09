const crypto = require('crypto')
const GitHubWebhook = require('../../../lib/GitHubWebhook')

const PATH = '/v1/webhook'
const payload = {
  number: 42,
  repository: { name: 'my-repo', owner: { login: 'jane' } }
}

const sign = (secret, body) =>
  'sha1=' + crypto.createHmac('sha1', secret).update(JSON.stringify(body)).digest('hex')

// A request GitHub would send; `headers` are merged into the defaults
// (set one to undefined to leave it out), other fields replace them.
const getRequest = ({ headers = {}, ...rest } = {}) => ({
  method: 'POST',
  url: PATH,
  body: payload,
  ...rest,
  headers: {
    'x-github-delivery': 'delivery-id',
    'x-github-event': 'pull_request',
    ...headers
  }
})

const getResponse = () => {
  const send = jest.fn()
  const status = jest.fn(() => ({ send }))

  return { send, status }
}

// The middleware calls handlers asynchronously, after responding
const flushPromises = () => new Promise(resolve => setImmediate(resolve))

let handler
let next

beforeEach(() => {
  handler = jest.fn()
  next = jest.fn()
})

describe('GitHub webhook middleware', () => {
  test('calls the handler for the event with the repository name and payload, and replies 200', async () => {
    const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: handler } })
    const res = getResponse()

    middleware(getRequest(), res, next)
    await flushPromises()

    expect(next).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(200)
    expect(res.send).toHaveBeenCalledWith({ success: true })
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith('my-repo', payload)
  })

  test('accepts a query string on the webhook path', async () => {
    const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: handler } })
    const res = getResponse()

    middleware(getRequest({ url: `${PATH}?foo=bar` }), res, next)
    await flushPromises()

    expect(next).not.toHaveBeenCalled()
    expect(handler).toHaveBeenCalledTimes(1)
  })

  test('replies 200 without calling anything for events with no handler', async () => {
    const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: handler } })
    const res = getResponse()

    middleware(getRequest({ headers: { 'x-github-event': 'ping' } }), res, next)
    await flushPromises()

    expect(res.status).toHaveBeenCalledWith(200)
    expect(handler).not.toHaveBeenCalled()
  })

  test('passes the payload with an undefined repository name if it has none', async () => {
    const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: handler } })

    middleware(getRequest({ body: { zen: 'hi' } }), getResponse(), next)
    await flushPromises()

    expect(handler).toHaveBeenCalledWith(undefined, { zen: 'hi' })
  })

  test('logs a handler rejection instead of leaving it unhandled', async () => {
    const error = new Error('could not delete branch')
    const failingHandler = jest.fn(() => Promise.reject(error))
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: failingHandler } })
    const res = getResponse()

    middleware(getRequest(), res, next)
    await flushPromises()

    expect(res.status).toHaveBeenCalledWith(200)
    expect(consoleError).toHaveBeenCalledWith('Webhook handler error:', error)
    consoleError.mockRestore()
  })

  test('also catches a handler that throws synchronously', async () => {
    const error = new Error('boom')
    const throwingHandler = jest.fn(() => { throw error })
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})
    const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: throwingHandler } })

    middleware(getRequest(), getResponse(), next)
    await flushPromises()

    expect(consoleError).toHaveBeenCalledWith('Webhook handler error:', error)
    consoleError.mockRestore()
  })

  describe('requests it does not handle', () => {
    test.each([
      ['a GET to the webhook path', { method: 'GET' }],
      ['a POST to another path', { url: '/v2/entry/jane/my-repo/master/comments' }],
      ['a POST to a path that only starts with the webhook path', { url: `${PATH}/extra` }]
    ])('passes %s on to the next middleware', (label, overrides) => {
      const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: handler } })
      const res = getResponse()

      middleware(getRequest(overrides), res, next)

      expect(next).toHaveBeenCalledTimes(1)
      expect(res.status).not.toHaveBeenCalled()
      expect(handler).not.toHaveBeenCalled()
    })
  })

  describe('invalid requests', () => {
    test.each([
      ['the delivery id is missing', { headers: { 'x-github-delivery': undefined } }, 'No id found in the request'],
      ['the event name is missing', { headers: { 'x-github-event': undefined } }, 'No event found in the request'],
      ['there is no parsed body', { body: undefined }, 'Make sure body-parser is used']
    ])('replies 400 if %s', async (label, overrides, message) => {
      const middleware = GitHubWebhook({ path: PATH, handlers: { pull_request: handler } })
      const res = getResponse()

      middleware(getRequest(overrides), res, next)
      await flushPromises()

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.send).toHaveBeenCalledWith({ error: message })
      expect(handler).not.toHaveBeenCalled()
      expect(next).not.toHaveBeenCalled()
    })
  })

  describe('with a secret', () => {
    const secret = 'webhook-secret'

    test('accepts a request with a valid signature', async () => {
      const middleware = GitHubWebhook({ path: PATH, secret, handlers: { pull_request: handler } })
      const res = getResponse()

      middleware(getRequest({ headers: { 'x-hub-signature': sign(secret, payload) } }), res, next)
      await flushPromises()

      expect(res.status).toHaveBeenCalledWith(200)
      expect(handler).toHaveBeenCalledTimes(1)
    })

    test.each([
      ['the signature is missing', undefined, 'No signature found in the request'],
      ['the signature was made with another secret', sign('wrong-secret', payload), 'Failed to verify signature'],
      ['the signature has a different length', 'sha1=abc', 'Failed to verify signature']
    ])('replies 400 if %s', async (label, signature, message) => {
      const middleware = GitHubWebhook({ path: PATH, secret, handlers: { pull_request: handler } })
      const res = getResponse()

      middleware(getRequest({ headers: { 'x-hub-signature': signature } }), res, next)
      await flushPromises()

      expect(res.status).toHaveBeenCalledWith(400)
      expect(res.send).toHaveBeenCalledWith({ error: message })
      expect(handler).not.toHaveBeenCalled()
    })
  })

  test('is registered on POST /v1/webhook and calls the pull request controller', async () => {
    jest.resetModules()
    const mockHandlePR = jest.fn(() => Promise.resolve())

    jest.doMock('../../../controllers/handlePR', () => mockHandlePR)

    const StaticmanAPI = require('../../../server')
    const api = new StaticmanAPI()
    const port = await new Promise(resolve => {
      const instance = api.server.listen(0, () => resolve(instance.address().port))

      api.instance = instance
    })

    try {
      const res = await fetch(`http://localhost:${port}${PATH}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-github-delivery': 'delivery-id',
          'x-github-event': 'pull_request'
        },
        body: JSON.stringify(payload)
      })

      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ success: true })
      await flushPromises()
      expect(mockHandlePR).toHaveBeenCalledWith('my-repo', payload)
    } finally {
      api.close()
      jest.dontMock('../../../controllers/handlePR')
    }
  })
})
