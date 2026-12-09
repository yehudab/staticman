const nock = require('nock').default
const akismet = require('../../../lib/Akismet')

const credentials = { apiKey: 'test-akismet-key', blog: 'https://blog.example.com' }
const comment = {
  user_ip: '1.2.3.4',
  user_agent: 'Mozilla/5.0',
  comment_type: 'comment',
  comment_author: 'Jane',
  comment_author_email: undefined,
  comment_content: 'Hello there'
}

afterEach(() => nock.cleanAll())

describe('Akismet client', () => {
  test('POSTs the comment over HTTPS as a form and resolves false for ham', async () => {
    let sentBody

    const scope = nock('https://rest.akismet.com')
      .post('/1.1/comment-check', body => {
        sentBody = body
        return true
      })
      .matchHeader('content-type', /application\/x-www-form-urlencoded/)
      .reply(200, 'false')

    await expect(akismet.checkComment(credentials, comment)).resolves.toBe(false)
    expect(scope.isDone()).toBe(true)
    expect(sentBody).toEqual({
      api_key: 'test-akismet-key',
      blog: 'https://blog.example.com',
      user_ip: '1.2.3.4',
      user_agent: 'Mozilla/5.0',
      comment_type: 'comment',
      comment_author: 'Jane',
      comment_content: 'Hello there'
    })
  })

  test('resolves true for spam', async () => {
    nock('https://rest.akismet.com').post('/1.1/comment-check').reply(200, 'true')

    await expect(akismet.checkComment(credentials, comment)).resolves.toBe(true)
  })

  test('rejects with the debug help when the API key is invalid', async () => {
    nock('https://rest.akismet.com')
      .post('/1.1/comment-check')
      .reply(200, 'invalid', { 'X-akismet-debug-help': 'Empty "api_key" value' })

    await expect(akismet.checkComment(credentials, comment))
      .rejects.toThrow('Empty "api_key" value')
  })

  test('rejects on HTTP errors', async () => {
    nock('https://rest.akismet.com').post('/1.1/comment-check').reply(500, 'oops')

    await expect(akismet.checkComment(credentials, comment)).rejects.toThrow('HTTP 500')
  })
})
