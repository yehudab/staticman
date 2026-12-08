const CatchAllApiMock = require('./CatchAllApiMock')
const cloneDeep = require('lodash/cloneDeep')
const config = require('./../../config')
const objectPath = require('object-path')
const { markdownTable } = require('markdown-table')
const { NodeRSA } = require('node-rsa')
const http = require('http')
const sampleData = require('./sampleData')
const SiteConfig = require('./../../siteConfig')
const yaml = require('js-yaml')

// Disable console.log() for tests
if (process.env.TEST_DEV !== 'true') {
  console.debug = console.log
  console.log = jest.fn()
  console.warn = jest.fn()
}

const rsa = new NodeRSA()
rsa.importKey(config.get('rsaPrivateKey'), 'private')

const fields = {
  name: 'Eduardo Bouças',
  email: 'mail@eduardoboucas.com',
  url: 'https://eduardoboucas.com',
  message: 'This is a sample comment'
}

const parameters = {
  branch: 'master',
  property: 'comments',
  repository: 'foobar',
  username: 'johndoe',
  version: '2'
}

const parsedConfig = yaml.load(sampleData.config1, 'utf8')
const siteConfig = SiteConfig(parsedConfig.comments, rsa)

module.exports.baseUrl = ''

module.exports.decrypt = text => {
  return rsa.decrypt(text, 'utf8')
}

module.exports.encrypt = text => {
  return rsa.encrypt(text, 'base64')
}

module.exports.getCatchAllApiMock = callback => {
  return new CatchAllApiMock(callback)
}

module.exports.getConfig = () => {
  const config = cloneDeep(siteConfig)
  config.getRaw = key => objectPath.get(parsedConfig, `comments.${key}`)

  return config
}

module.exports.getConfigObject = () => {
  return {
    file: 'path/to/staticman.yml',
    path: 'comments'
  }
}

module.exports.getFields = () => {
  return Object.assign({}, fields)
}

module.exports.getFieldsTable = () => {
  let rows = [
    ['Field', 'Content']
  ]

  Object.keys(fields).forEach(field => {
    rows.push([field, fields[field]])
  })

  return markdownTable(rows)
}

module.exports.getMockRequest = () => {
  return {
    headers: {
      'x-forwarded-for': '123.456.78.9'
    },
    params: Object.assign({}, parameters)
  }
}

module.exports.getMockResponse = () => {
  const redirectFn = jest.fn()
  const sendFn = jest.fn()
  const statusFn = jest.fn(code => ({
    send: sendFn
  }))

  return {
    redirect: redirectFn,
    send: sendFn,
    status: statusFn
  }
}

module.exports.getParameters = () => Object.assign({}, parameters)

module.exports.getParsedConfig = () => {
  return yaml.load(sampleData.config1, 'utf8')
}

module.exports.getUserAgent = () => {
  return 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_12_4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/58.0.3029.110 Safari/537.36'
}

// Requests the local test server. Uses `http` rather than `fetch`, since tests
// mock the global `fetch` for outgoing API calls. Mimics `request-promise`:
// resolves to the body on 2xx, otherwise rejects with
// `{ statusCode, error: body, response: { body } }`.
module.exports.wrappedRequest = options => {
  const { uri, method = 'GET', headers = {}, body } = typeof options === 'string'
    ? { uri: options }
    : options

  return new Promise((resolve, reject) => {
    const req = http.request(`http://localhost:${config.get('port')}${uri}`, { method, headers }, res => {
      let data = ''

      res.setEncoding('utf8')
      res.on('data', chunk => { data += chunk })
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          return resolve(data)
        }

        reject({ statusCode: res.statusCode, error: data, response: { body: data } }) // eslint-disable-line prefer-promise-reject-errors
      })
    })

    req.on('error', reject)

    if (body) req.write(body)

    req.end()
  })
}
