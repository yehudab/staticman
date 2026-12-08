const nock = require('nock').default
const oauth = require('../../../lib/OAuth')

describe('OAuth access tokens', () => {
  test('requests OAuth access token from GitHub', () => {
    const accessToken = 'asdfghjkl'
    const clientId = '123456789'
    const clientSecret = '1q2w3e4r5t6y7u8i9o'
    const code = 'abcdefghijklmnopqrst'
    const redirectUri = 'http://my-test-site.com'

    nock(/github\.com/)
      .post('/login/oauth/access_token')
      .query({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri
      })
      .reply(200, {
        access_token: accessToken
      })

    return oauth.requestGitHubAccessToken(code, clientId, clientSecret, redirectUri)
      .then(token => expect(token).toEqual(accessToken))
  })

  test('requests OAuth access token from GitLab', () => {
    const accessToken = 'asdfghjkl'
    const clientId = '123456789'
    const clientSecret = '1q2w3e4r5t6y7u8i9o'
    const code = 'abcdefghijklmnopqrst'
    const redirectUri = 'http://my-test-site.com'

    nock(/gitlab\.com/)
      .post('/oauth/token')
      .query({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: redirectUri
      })
      .reply(200, {
        access_token: accessToken
      })

    return oauth.requestGitLabAccessToken(code, clientId, clientSecret, redirectUri)
      .then(token => expect(token).toEqual(accessToken))
  })

  test('rejects with the status code and response, without the client secret', async () => {
    const clientSecret = 'super-secret-value'

    nock(/github\.com/)
      .post('/login/oauth/access_token')
      .query(true)
      .reply(401, { error: 'bad_verification_code' })

    const err = await oauth.requestGitHubAccessToken('code', 'id', clientSecret, 'http://x')
      .then(() => { throw new Error('should have rejected') }, err => err)

    expect(err.statusCode).toBe(401)
    expect(err._smErrorCode).toBe('GITHUB_AUTH_FAILED')
    expect(err.message).toContain('bad_verification_code')
    expect(JSON.stringify(err)).not.toContain(clientSecret)
  })
})
