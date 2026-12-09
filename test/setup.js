// nock intercepts fetch through a process-wide hook, but Jest gives each test
// file its own copy of the nock module. When several test files run in the
// same worker, the first file's copy would keep the hook and the next files'
// interceptors would never match (ERR_NOCK_NO_MATCH). Release the hook after
// each test file so the next file's copy installs its own.
const nock = require('nock').default

beforeAll(() => {
  if (!nock.isActive()) nock.activate()
})

afterAll(() => {
  nock.cleanAll()
  nock.restore()
})
