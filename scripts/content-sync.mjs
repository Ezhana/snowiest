#!/usr/bin/env node
/**
 * Sync the private content repository into `.content/`.
 *
 * The site reads content through Astro Content Collections from `.content/`, which is gitignored
 * in this repository. Local development and the deployment workflow clone the private repository;
 * forks and pull-request builds can use the checked-in `examples/content` instead.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CONTENT_DIR = join(ROOT, '.content')
const EXAMPLE_DIR = join(ROOT, 'examples', 'content')
const DEFAULT_REPOSITORY = 'git@github.com:Ezhana/snowiest-content.git'

const args = new Set(process.argv.slice(2))
const known = new Set(['--update', '--fallback', '--require'])
const unknown = [...args].filter((arg) => !known.has(arg))

if (unknown.length > 0) {
  console.error(
    `✗ 未知参数：${unknown.join(' ')}。用法：node scripts/content-sync.mjs [--update] [--fallback] [--require]`,
  )
  process.exit(1)
}

const update = args.has('--update')
const fallback = args.has('--fallback') || process.env.CONTENT_FALLBACK === '1'
const required = args.has('--require')

/** Content is usable only when both the collections and the tag registry are present. */
function hasContent() {
  return existsSync(join(CONTENT_DIR, 'blog')) && existsSync(join(CONTENT_DIR, 'tags'))
}

function contentVersion() {
  try {
    return execFileSync('git', ['-C', CONTENT_DIR, 'rev-parse', '--short', 'HEAD'], {
      encoding: 'utf8',
    }).trim()
  } catch {
    return 'example content'
  }
}

async function copyExamples() {
  await rm(CONTENT_DIR, { recursive: true, force: true })
  await cp(EXAMPLE_DIR, CONTENT_DIR, { recursive: true })
  console.log('使用示例内容 → .content/')
}

function cloneContent() {
  const repository = process.env.CONTENT_REPO_URL || DEFAULT_REPOSITORY
  console.log(`同步内容仓库 ${repository} → .content/`)
  execFileSync('git', ['clone', '--depth', '1', repository, CONTENT_DIR], { stdio: 'inherit' })
}

async function main() {
  if (hasContent()) {
    if (update && existsSync(join(CONTENT_DIR, '.git'))) {
      console.log('更新内容仓库…')
      execFileSync('git', ['-C', CONTENT_DIR, 'pull', '--ff-only'], { stdio: 'inherit' })
    }

    console.log(`内容版本：${contentVersion()}`)
    return
  }

  await rm(CONTENT_DIR, { recursive: true, force: true })

  if (required) {
    console.error('✗ 缺少 .content/。部署前需要先检出私有内容仓库。')
    process.exit(1)
  }

  if (fallback) {
    await copyExamples()
    console.log('内容版本：example content')
    return
  }

  try {
    cloneContent()
  } catch {
    console.error('✗ 无法同步内容仓库。若只需要示例内容，运行 CONTENT_FALLBACK=1 pnpm build。')
    process.exit(1)
  }

  console.log(`内容版本：${contentVersion()}`)
}

await main()
