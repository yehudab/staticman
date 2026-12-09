'use strict'

const config = require('../config')
const { ApiError } = require('./ErrorHandler')
const errorHandler = require('./ErrorHandler')

const TIMEOUT_MS = 10000

// POSTs to an OAuth token endpoint and resolves to the access token.
// Failures reject with an `ApiError` that holds only the status code and the
// provider's response body: never the request URL, which contains the client
// secret.
async function requestAccessToken (uri, params) {
  const url = new URL(uri)

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }

  let res

  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    })
  } catch (err) {
    throw new ApiError(`OAuth token request failed: ${err.name}`, 502)
  }

  const text = await res.text()

  if (!res.ok) {
    throw new ApiError(`${res.status} - ${text.slice(0, 500)}`, res.status)
  }

  try {
    return JSON.parse(text).access_token
  } catch (err) {
    throw new ApiError('OAuth token response is not valid JSON', 502)
  }
}

const requestGitHubAccessToken = (code, clientId, clientSecret, redirectUri) => {
  return requestAccessToken(config.get('githubAccessTokenUri'), {
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri
  })
    .catch(err => Promise.reject(errorHandler('GITHUB_AUTH_FAILED', {err})))
}

const requestGitLabAccessToken = (code, clientId, clientSecret, redirectUri) => {
  return requestAccessToken(config.get('gitlabAccessTokenUri'), {
    code,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'authorization_code',
    redirect_uri: redirectUri
  })
    .catch(err => Promise.reject(errorHandler('GITLAB_AUTH_FAILED', {err})))
}

module.exports = {
  requestGitHubAccessToken,
  requestGitLabAccessToken
}
