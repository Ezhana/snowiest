import { getCollection, type CollectionEntry } from 'astro:content'
import { localizedValue } from '../i18n/localized'
import type { Lang } from '../i18n/ui'
import { assertKnownTags, type TagId } from './tags'

/** Content record behind a link; pages and components consume `LinkView` instead. */
export type Link = CollectionEntry<'links'>

/** What a link card needs, with its localized text already resolved. */
export interface LinkView {
  slug: string
  url: string
  name: string
  description?: string
  tag?: TagId
  icon?: string
  /** Curated friend-list membership; the Links page renders friends in `order` sequence. */
  friend: boolean
  /** Render the card dimmed and non-interactive; the link stays in every listing. */
  disabled: boolean
  /** Localized explanation, shown as the disabled card's hover title. */
  disabledReason?: string
}

/** Display name in `lang`, falling back to the other language; the schema guarantees one exists. */
export function linkName(link: Link, lang: Lang): string {
  const name = localizedValue(link.data.names, lang)
  if (!name) throw new Error(`Link "${link.id}" has no name in any language.`)
  return name
}

/** Bilingual description with cross-language fallback; `undefined` when the link has none. */
export function linkDescription(link: Link, lang: Lang): string | undefined {
  return localizedValue(link.data.description, lang)
}

/** Bilingual reason a link is disabled, with cross-language fallback. */
export function linkDisabledReason(link: Link, lang: Lang): string | undefined {
  return localizedValue(link.data.disabledReason, lang)
}

/** Map a content record to the localized card model. */
export function toLinkView(link: Link, lang: Lang): LinkView {
  return {
    slug: link.data.slug,
    url: link.data.url,
    name: linkName(link, lang),
    description: linkDescription(link, lang),
    tag: link.data.tag,
    icon: link.data.icon,
    friend: link.data.friend,
    disabled: link.data.disabled,
    disabledReason: linkDisabledReason(link, lang),
  }
}

/** A slug is the link's stable identity, so duplicates would make the order ambiguous. */
function assertLinkConventions(links: Link[]): void {
  const seen = new Set<string>()

  for (const link of links) {
    const { slug } = link.data
    if (seen.has(slug)) {
      throw new Error(`Duplicate link slug "${slug}": ${link.id}`)
    }
    seen.add(slug)
  }
}

/**
 * All links in a stable display order: explicit `order` first, then slug. Friend links carry a
 * deliberate position; every other link keeps the deterministic slug order.
 */
export async function getLinks(): Promise<Link[]> {
  const links = await getCollection('links')
  await assertKnownTags(links)
  assertLinkConventions(links)
  return [...links].sort(
    (a, b) =>
      a.data.order - b.data.order ||
      (a.data.slug < b.data.slug ? -1 : a.data.slug > b.data.slug ? 1 : 0),
  )
}

/** Links carrying `tag`, in the same stable display order. */
export async function getLinksByTag(tag: TagId): Promise<Link[]> {
  return (await getLinks()).filter((link) => link.data.tag === tag)
}

/** Friend links, in the curated `order` sequence defined in their frontmatter. */
export async function getFriendLinks(): Promise<Link[]> {
  return (await getLinks()).filter((link) => link.data.friend)
}

/**
 * The site's own link, also featured in the "this site" reference panel. Exactly one link must
 * carry `self: true`; a missing or duplicated marker fails the build instead of silently dropping
 * the panel.
 */
export async function getSelfLink(): Promise<Link> {
  const selfLinks = (await getLinks()).filter((link) => link.data.self)

  if (selfLinks.length !== 1) {
    throw new Error(
      `Expected exactly one link with "self: true", found ${selfLinks.length}. Mark the site's own link in src/content/links/.`,
    )
  }

  return selfLinks[0]
}

/** All links as localized cards, in the same stable display order as `getLinks`. */
export async function getLinkViews(lang: Lang): Promise<LinkView[]> {
  return (await getLinks()).map((link) => toLinkView(link, lang))
}

/** Links carrying `tag` as localized cards. */
export async function getLinkViewsByTag(tag: TagId, lang: Lang): Promise<LinkView[]> {
  return (await getLinksByTag(tag)).map((link) => toLinkView(link, lang))
}

/** Friend links as localized cards, in the curated `order` sequence. */
export async function getFriendLinkViews(lang: Lang): Promise<LinkView[]> {
  return (await getFriendLinks()).map((link) => toLinkView(link, lang))
}

/** The site's own link as a localized card, for the "this site" reference panel. */
export async function getSelfLinkView(lang: Lang): Promise<LinkView> {
  return toLinkView(await getSelfLink(), lang)
}
