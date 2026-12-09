#! /usr/bin/env node

// Prints coverage/coverage-summary.json (Jest's `json-summary` reporter) as a
// Markdown report. CI appends it to the job summary ($GITHUB_STEP_SUMMARY).

const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '../..')
const summary = JSON.parse(fs.readFileSync(path.join(root, 'coverage', 'coverage-summary.json'), 'utf8'))

const pct = metric => `${metric.pct.toFixed(1)}%`
const icon = metric => metric.pct >= 90 ? '🟢' : metric.pct >= 60 ? '🟡' : '🔴'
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
