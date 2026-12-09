#! /usr/bin/env node

// Reads coverage/coverage-summary.json (Jest's `json-summary` reporter).
//
// Default: prints a Markdown report. CI appends it to the job summary
// ($GITHUB_STEP_SUMMARY).
// --badge: prints a shields.io endpoint badge (https://shields.io/badges/endpoint-badge)
// for the overall line coverage. CI publishes it to the `badges` branch.

const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../..')
const summary = JSON.parse(fs.readFileSync(path.join(root, 'coverage', 'coverage-summary.json'), 'utf8'))

const pct = metric => `${metric.pct.toFixed(1)}%`
const level = metric => metric.pct >= 90 ? 'good' : metric.pct >= 60 ? 'ok' : 'poor'
const icon = metric => ({ good: '🟢', ok: '🟡', poor: '🔴' })[level(metric)]

if (process.argv.includes('--badge')) {
  console.log(JSON.stringify({
    schemaVersion: 1,
    label: 'coverage',
    message: pct(summary.total.lines),
    color: ({ good: 'brightgreen', ok: 'yellow', poor: 'red' })[level(summary.total.lines)]
  }))
  process.exit(0)
}
const row = (name, m) => `| ${name} | ${icon(m.lines)} ${pct(m.lines)} | ${pct(m.branches)} | ${pct(m.functions)} | ${m.lines.covered}/${m.lines.total} |`
const header = [
  '| File | Lines | Branches | Functions | Covered lines |',
  '|---|---|---|---|---|'
]

const files = Object.entries(summary)
  .filter(([name]) => name !== 'total')
  .map(([name, metrics]) => [path.relative(root, name), metrics])
  .sort(([a, ma], [b, mb]) => ma.lines.pct - mb.lines.pct || a.localeCompare(b))

const lines = [
  '## Test coverage',
  '',
  ...header,
  row('**All files**', summary.total),
  '',
  '<details><summary>Per file (lowest line coverage first)</summary>',
  '',
  ...header,
  ...files.map(([name, metrics]) => row(`\`${name}\``, metrics)),
  '',
  '</details>'
]

console.log(lines.join('\n'))
