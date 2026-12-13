/**
 * Tag registry stored as one Markdown file per tag under `src/content/tags/`.
 *
 * The filename is the tag id; the frontmatter carries the bilingual label and the navigation
 * order. The site reads the same files through the `tags` content collection, so this module and
 * `src/lib/tags.ts` must agree on the format.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as parseYaml } from 'yaml'
import { TAGS_CONTENT_DIR } from '../src/lib/content-paths.ts'

const LANGUAGES = ['zh', 'en']

export const TAG_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const TAGS_DIR = join(ROOT, TAGS_CONTENT_DIR)

function fail(message) {
  throw new Error(message)
}

/** Write the same style Prettier enforces, so `pnpm format:check` stays green after `tag add`. */
async function formatTagSource(source, file) {
  const { format, resolveConfig } = await import('prettier')
  const config = (await resolveConfig(file)) ?? {}
  return format(source, { ...config, parser: 'markdown' })
}

function readFrontmatter(source, file) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/.exec(source)
  if (!match) fail(`标签文件缺少 frontmatter：${file}`)

  let data
  try {
    data = parseYaml(match[1])
  } catch (error) {
    fail(`标签文件 frontmatter 不是合法 YAML（${file}）：${error.message}`)
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    fail(`标签文件 frontmatter 必须是对象：${file}`)
  }

  return data
}

/** Read and validate the tag registry, ordered like the site navigation. */
export async function readTags() {
  let entries
  try {
    entries = await readdir(TAGS_DIR)
  } catch (error) {
    fail(`无法读取标签目录 ${TAGS_DIR}：${error.message}`)
  }

  const tags = []

  for (const file of entries.filter((name) => /\.(md|mdx)$/.test(name)).sort()) {
    const id = file.replace(/\.(md|mdx)$/, '')
    if (!TAG_ID_PATTERN.test(id)) {
      fail(`标签文件名不是合法 id：${file}。只能使用小写英文字母、数字和连字符。`)
    }

    const data = readFrontmatter(await readFile(join(TAGS_DIR, file), 'utf8'), file)
    const label = data.label
    if (!label || typeof label !== 'object' || Array.isArray(label)) {
      fail(`标签 "${id}" 缺少 label。`)
    }

    const labels = {}
    for (const lang of LANGUAGES) {
      const value = label[lang]
      if (typeof value !== 'string' || value.trim() === '') {
        fail(`标签 "${id}" 缺少 ${lang} 名称。`)
      }
      labels[lang] = value.trim()
    }

    const order = data.order ?? 1000
    if (!Number.isInteger(order)) fail(`标签 "${id}" 的 order 必须是整数。`)

    tags.push({ id, label: labels, order, file: join(TAGS_DIR, file) })
  }

  return tags.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

/** Create a tag file. Refuses to overwrite an existing tag. */
export async function addTag({ id, zh, en }) {
  if (!TAG_ID_PATTERN.test(id)) {
    fail(`无效的标签 id "${id}"：只能使用小写英文字母、数字和连字符。`)
  }

  const tags = await readTags()
  if (tags.some((tag) => tag.id === id)) fail(`标签已存在：${id}`)

  const order = tags.reduce((max, tag) => Math.max(max, tag.order), 0) + 10
  await mkdir(TAGS_DIR, { recursive: true })
  const file = join(TAGS_DIR, `${id}.md`)
  const source = [
    '---',
    'label:',
    `  zh: ${JSON.stringify(zh)}`,
    `  en: ${JSON.stringify(en)}`,
    `order: ${order}`,
    '---',
    '',
  ].join('\n')

  await writeFile(file, await formatTagSource(source, file), 'utf8')
  return file
}

/** Remove a tag file. Callers are responsible for checking references first. */
export async function removeTag(tag) {
  await rm(tag.file, { force: false })
  return tag.file
}
