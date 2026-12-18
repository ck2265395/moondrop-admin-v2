#!/usr/bin/env node
/**
 * 生成前端更新记录：取最近 N 条约定式提交，输出 src/assets/changelog.json
 *
 * 该文件属于构建产物（已在 .gitignore 中忽略）：
 * - npm install / dev / build / ts-check 时自动生成，不需要手工维护
 * - 内容随提交变化是预期行为，因为不纳入版本跟踪，不会产生 diff 噪声
 *
 * 可用环境变量：
 *   CHANGELOG_LIMIT=20         取最近多少条提交（默认 10）
 *   CHANGELOG_INCLUDE_ALL=1    不过滤 chore/docs/style/test/build/ci
 */
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT = resolve(root, 'src', 'assets', 'changelog.json')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))

const LIMIT = Number(process.env.CHANGELOG_LIMIT ?? 10)
const INCLUDE_ALL = process.env.CHANGELOG_INCLUDE_ALL === '1'

const EXCLUDED_TYPES = new Set([
  'chore',
  'docs',
  'style',
  'test',
  'build',
  'ci',
])

const TYPE_LABEL = {
  feat: '新增',
  fix: '修复',
  perf: '优化',
  refactor: '优化',
  revert: '其他',
  other: '其他',
}

const FIELD_SEPARATOR = '\u001f'

function safeRunGit(args, fallback = '') {
  try {
    return execSync(`git ${args}`, { cwd: root, encoding: 'utf8' }).trim()
  } catch {
    return fallback
  }
}

function parseSubject(subject) {
  const matched = subject.match(/^([a-zA-Z]+)(?:\(([^)]*)\))?!?:\s*(.+)$/)
  if (!matched) {
    return { type: 'other', scope: '', summary: subject }
  }
  const [, rawType, scope = '', summary] = matched
  const type = rawType.toLowerCase()
  return {
    type: type in TYPE_LABEL ? type : 'other',
    scope: scope.trim(),
    summary: summary.trim(),
  }
}

function loadCommits() {
  const output = safeRunGit(
    `log -n ${LIMIT} --date=short --pretty=format:%h${FIELD_SEPARATOR}%ad${FIELD_SEPARATOR}%s`,
  )
  if (!output) {
    return []
  }

  return output
    .split('\n')
    .map((line) => {
      const [hash, date, subject] = line.split(FIELD_SEPARATOR)
      const parsed = parseSubject(subject ?? '')
      return { hash, date, ...parsed }
    })
    .filter((commit) => INCLUDE_ALL || !EXCLUDED_TYPES.has(commit.type))
}

const notes = loadCommits()
const latestDate = notes[0]?.date ?? new Date().toISOString().slice(0, 10)

// commit / buildTime 由 .umirc.ts 通过 define 注入，这里不重复写入，保持产物结构稳定
const changelog = {
  version: `v${pkg.version}`,
  releases: [
    {
      version: `v${pkg.version}`,
      date: latestDate,
      tag: '',
      notes,
    },
  ],
}

mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, `${JSON.stringify(changelog, null, 2)}\n`, 'utf8')

console.log(`[changelog] ${changelog.version} -> 最近 ${notes.length} 条提交`)
