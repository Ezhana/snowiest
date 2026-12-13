import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import type { Lang } from './i18n/ui'
import {
  BLOG_CONTENT_DIR,
  LINKS_CONTENT_DIR,
  MOMENTS_CONTENT_DIR,
  TAGS_CONTENT_DIR,
} from './lib/content-paths'
import { momentDateFromId } from './lib/moment-id'
import { parseSiteDate } from './lib/site-date'

/**
 * Publication dates are either `YYYY-MM-DD` (site-time-zone midnight) or ISO 8601 with an explicit
 * offset. Rejecting offset-less and non-ISO strings keeps the instant independent of the build
 * machine's time zone; see `src/lib/site-date.ts`.
 */
const frontmatterDate = z
  .string()
  .transform((value) => parseSiteDate(value))
  .refine((date) => !Number.isNaN(date.getTime()), {
    message:
      'must be YYYY-MM-DD (site time zone) or ISO 8601 with an explicit UTC offset, e.g. 2026-11-17T18:30:00+08:00',
  })

const blog = defineCollection({
  // Load Markdown and MDX files in the `blog/` collection under `.content/`.
  loader: glob({ base: `./${BLOG_CONTENT_DIR}`, pattern: '**/*.{md,mdx}' }),
  // Type-check frontmatter using a schema
  schema: ({ image }) =>
    z
      .object({
        title: z.string().trim().min(1),
        description: z.string().trim().min(1),
        pubDate: frontmatterDate,
        updatedDate: frontmatterDate.optional(),
        heroImage: z.optional(image()),
        tags: z.array(z.string()).default([]),
        draft: z.boolean().default(false),
        // Language of the post body. Every language version lives in the post's folder, e.g.
        // `hello-astro/zh.md` and `hello-astro/en.md`; see docs/content-authoring.md.
        lang: z.enum(['zh', 'en']).default('zh'),
      })
      .superRefine((data, ctx) => {
        if (data.updatedDate && data.updatedDate.getTime() < data.pubDate.getTime()) {
          ctx.addIssue({
            code: 'custom',
            path: ['updatedDate'],
            message: 'updatedDate must not be earlier than pubDate',
          })
        }
      }),
})

/** A link slug is a stable identifier, so keep it URL-safe. */
const LINK_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/**
 * Bilingual text: every language is optional, but at least one must be present. Rendering falls
 * back through `localizedValue`, so a field may carry one or both languages.
 */
const localizedText = z
  .object({
    zh: z.string().trim().min(1).optional(),
    en: z.string().trim().min(1).optional(),
  } satisfies Record<Lang, z.ZodOptional<z.ZodString>>)
  .refine((text) => Boolean(text.zh || text.en), {
    message: 'must provide zh, en, or both',
  })

/** Taxonomy labels are always bilingual; the site renders both locales from the same registry. */
const bilingualText = z.object({
  zh: z.string().trim().min(1),
  en: z.string().trim().min(1),
})

const tags = defineCollection({
  // One file per tag: `.content/tags/<id>.md`, mirroring the links collection. The filename is
  // the tag id and the frontmatter carries the bilingual label and the navigation order.
  loader: glob({
    base: `./${TAGS_CONTENT_DIR}`,
    pattern: '**/*.{md,mdx}',
    generateId: ({ entry }) => entry.replace(/\.(md|mdx)$/, ''),
  }),
  schema: z.object({
    label: bilingualText,
    // Footer and filter order; tags without a deliberate position fall back to a stable tail.
    order: z.number().int().default(1000),
  }),
})

const links = defineCollection({
  // One file per link: `.content/links/<slug>.md`. A link is not necessarily a friend link;
  // the same collection holds friends, tools, references and other places worth listing.
  loader: glob({
    base: `./${LINKS_CONTENT_DIR}`,
    pattern: '**/*.{md,mdx}',
    // The loader otherwise uses the frontmatter `slug` as the entry id and silently drops
    // duplicates after a warning. Keep the file id path-based so the query layer can fail the
    // build on duplicate slugs.
    generateId: ({ entry }) => entry.replace(/\.(md|mdx)$/, ''),
  }),
  schema: z.object({
    slug: z
      .string()
      .regex(LINK_SLUG_PATTERN, 'slug must be lowercase ASCII words joined by hyphens'),
    names: localizedText,
    url: z.url(),
    // One-line introduction per language; optional, because a link without a description is
    // still worth listing.
    description: localizedText.optional(),
    tag: z.string().optional(),
    // Optional square icon (absolute URL). Listings fall back to the name's initial when the
    // link has none.
    icon: z.url().optional(),
    // A disabled link stays in every listing it belongs to, but renders dimmed and
    // non-interactive. Optional, defaulting to enabled.
    disabled: z.boolean().default(false),
    // Bilingual explanation for a disabled link, surfaced as the card's hover title. Optional,
    // because a disabled link is still meaningful without one.
    disabledReason: localizedText.optional(),
    // Curated friend-list membership and position. The Links page renders friends first, in
    // `order` sequence; every other link keeps the deterministic slug order.
    friend: z.boolean().default(false),
    order: z.number().int().default(1000),
    // Marks the site's own link, which also powers the "this site" reference panel.
    self: z.boolean().default(false),
  }),
})

const moments = defineCollection({
  loader: glob({
    base: `./${MOMENTS_CONTENT_DIR}`,
    pattern: '**/*.{md,mdx}',
    // The default id is slugified (lowercased, `+` stripped), which destroys the timestamp.
    // Moments derive their publication time from the filename, so keep it verbatim. Parsing it
    // here also fails the build on a malformed timestamp instead of breaking the first reader.
    generateId: ({ entry }) => {
      const id = entry.replace(/\.(md|mdx)$/, '')
      momentDateFromId(id)
      return id
    },
  }),
  // Moments are zero-configuration: the body carries the content, the filename carries the
  // timestamp, and everything else is optional. See docs/content-authoring.md.
  schema: z.object({
    tags: z.array(z.string()).default([]),
    lang: z.enum(['zh', 'en']).default('zh'),
  }),
})

export const collections = { blog, links, moments, tags }
