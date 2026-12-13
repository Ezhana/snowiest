import { getCollection, type CollectionEntry } from 'astro:content'
import { localizedValue } from '../i18n/localized'
import type { Lang } from '../i18n/ui'

/** A tag record; the collection stores one file per tag under `src/content/tags/`. */
export type TagEntry = CollectionEntry<'tags'>

/**
 * A tag id. The tag set lives in the content source, so membership is validated against the tag
 * collection while reading content instead of being encoded as a TypeScript union.
 */
export type TagId = string

export interface TagDefinition {
  id: string
  label: TagEntry['data']['label']
  order: number
}

/** A tag id is a URL segment: lowercase ASCII words joined by single hyphens. */
const TAG_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Every tag, ordered for navigation: explicit `order`, then id. */
export async function getTags(): Promise<TagDefinition[]> {
  const tags = await getCollection('tags')

  const definitions = tags.map((tag) => {
    if (!TAG_ID_PATTERN.test(tag.id)) {
      throw new Error(
        `Tag "${tag.id}" has an invalid id. Use lowercase ASCII words joined by hyphens, e.g. src/content/tags/engineering.md.`,
      )
    }

    return { id: tag.id, label: tag.data.label, order: tag.data.order }
  })

  return definitions.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

/** One tag by id; `undefined` when no file defines it. */
export async function getTag(id: string): Promise<TagDefinition | undefined> {
  return (await getTags()).find((tag) => tag.id === id)
}

/** Display label for `lang`, falling back through the site's localized-value policy. */
export async function getTagLabel(id: string, lang: Lang): Promise<string> {
  const tag = await getTag(id)
  return localizedValue(tag?.label, lang) ?? id
}

export interface TagRouteProps {
  tag: TagId
}

/** `getStaticPaths` data shared by the Chinese and English tag routes. */
export async function getTagStaticPaths(): Promise<
  Array<{ params: { tag: TagId }; props: TagRouteProps }>
> {
  return (await getTags()).map((tag) => ({
    params: { tag: tag.id },
    props: { tag: tag.id },
  }))
}

/** Minimal shape shared by blog posts, links and moments for tag-reference validation. */
interface TaggedEntry {
  filePath?: string
  id: string
  data: { tags?: string[]; tag?: string }
}

/**
 * Fail the build when content references a tag that no file defines. Runs on every read,
 * including drafts, so a typo cannot reach production silently.
 */
export async function assertKnownTags(entries: TaggedEntry[]): Promise<void> {
  const known = new Set((await getTags()).map((tag) => tag.id))

  for (const entry of entries) {
    const tagIds = entry.data.tags ?? (entry.data.tag ? [entry.data.tag] : [])

    for (const tagId of tagIds) {
      if (!known.has(tagId)) {
        throw new Error(
          `Unknown tag "${tagId}" in ${entry.filePath ?? entry.id}. Define src/content/tags/${tagId}.md or use one of: ${[...known].join(', ')}.`,
        )
      }
    }
  }
}
