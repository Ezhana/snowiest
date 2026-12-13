/**
 * Content collection directories, relative to the project root.
 *
 * The content lives in the private `snowiest-content` repository and is synced into `.content/`
 * by `scripts/content-sync.mjs`; `.content` is gitignored here. Shared by the Astro loaders, the
 * query layer and the content CLI, so the CLI writes to the same places the site reads from.
 */
const CONTENT_DIR = '.content'

export const BLOG_CONTENT_DIR = `${CONTENT_DIR}/blog`
export const LINKS_CONTENT_DIR = `${CONTENT_DIR}/links`
export const MOMENTS_CONTENT_DIR = `${CONTENT_DIR}/moments`
export const TAGS_CONTENT_DIR = `${CONTENT_DIR}/tags`
