#!/usr/bin/env node
/**
 * 生成前端更新记录：解析约定式提交，输出 src/assets/changelog.json
 *
 * - 有 v* 标签时：按标签倒序分组，每个标签一个版本
 * - 无标签时：以 package.json 的 version 作为单一版本，取最近 N 条提交
 *
 * 可用环境变量：
 *   CHANGELOG_LIMIT=200        未打标签时最多取多少条提交（默认 100）
 *   CHANGELOG_INCLUDE_ALL=1    不过滤 chore/docs/style/test/build/ci
 */
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUTPUT = resolve(root, 'src', 'assets', 'changelog.json')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))

const LIMIT = Number(process.env.CHANGELOG_LIMIT ?? 100)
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

function runGit(args) {
  return execSync(`git ${args}`, { cwd: root, encoding: 'utf8' }).trim()
}

function safeRunGit(args, fallback = '') {
  try {
    return runGit(args)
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

function loadCommits(range) {
  const args = range
    ? `log ${range} --date=short --pretty=format:%h${FIELD_SEPARATOR}%ad${FIELD_SEPARATOR}%s`
    : `log -n ${LIMIT} --date=short --pretty=format:%h${FIELD_SEPARATOR}%ad${FIELD_SEPARATOR}%s`

  const output = safeRunGit(args)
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

function buildReleases() {
  const tags = safeRunGit("tag --list 'v*' --sort=-creatordate")
    .split('\n')
    .map((tag) => tag.trim())
    .filter(Boolean)

  if (tags.length === 0) {
    return [
      {
        version: `v${pkg.version}`,
        date: new Date().toISOString().slice(0, 10),
        tag: '',
        notes: loadCommits(''),
      },
    ]
  }

  return tags.map((tag, index) => {
    const previousTag = tags[index + 1]
    const range = previousTag ? `${previousTag}..${tag}` : tag
    return {
      version: tag,
      date: safeRunGit(`log -1 --date=short --pretty=format:%ad ${tag}`),
      tag,
      notes: loadCommits(range),
    }
  })
}

const changelog = {
  version: `v${pkg.version}`,
  commit: safeRunGit('rev-parse --short HEAD', 'dev'),
  buildTime: new Date().toISOString(),
  releases: buildReleases(),
}

mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, `${JSON.stringify(changelog, null, 2)}\n`, 'utf8')

const totalNotes = changelog.releases.reduce(
  (sum, release) => sum + release.notes.length,
  0,
)
console.log(
  `[changelog] ${changelog.version} @ ${changelog.commit} -> ` +
    `${changelog.releases.length} 个版本 / ${totalNotes} 条变更`,
)
