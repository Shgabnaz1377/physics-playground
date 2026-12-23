/**
 * Build-time helpers that turn the single-page app's index.html into one static HTML file per
 * route, each with its own title, description, canonical URL and social-preview tags. Link
 * previews (Slack, LinkedIn, X, WhatsApp) and most crawlers do not run JavaScript, so without
 * this every shared simulation link would show the same generic card.
 */

export interface PageMeta {
  /** Path of the page, starting with '/'. */
  path: string
  title: string
  description: string
  /** Path of the 1200×630 preview image under public/, starting with '/'. */
  image: string
  imageAlt: string
  /** Search-engine structured data (schema.org) for this page, written as JSON-LD. */
  jsonLd?: Record<string, unknown>
}

const SEO_BLOCK = /<!-- seo:start -->[\s\S]*?<!-- seo:end -->/

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function absoluteUrl(siteUrl: string, path: string): string {
  return siteUrl.replace(/\/+$/, '') + path
}

/**
 * JSON for an inline <script type="application/ld+json">. JSON.stringify leaves `<` alone, so a
 * value containing `</script>` could end the element early; escaping it (and the line separators
 * that old parsers trip on) keeps the block inert.
 */
export function jsonLdScript(data: Record<string, unknown>): string {
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  return `<script type="application/ld+json">${json}</script>`
}

/** The <head> tags for one page. */
export function seoTags(siteUrl: string, siteName: string, page: PageMeta): string {
  const url = escapeHtml(absoluteUrl(siteUrl, page.path))
  const image = escapeHtml(absoluteUrl(siteUrl, page.image))
  const title = escapeHtml(page.title)
  const description = escapeHtml(page.description)
  const alt = escapeHtml(page.imageAlt)
  return [
    '<!-- seo:start -->',
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(siteName)}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${image}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${alt}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${image}" />`,
    ...(page.jsonLd ? [jsonLdScript(page.jsonLd)] : []),
    '<!-- seo:end -->',
  ].join('\n    ')
}

/** Replace the seo block of index.html with the tags for `page`. */
export function renderPage(template: string, siteUrl: string, siteName: string, page: PageMeta): string {
  if (!SEO_BLOCK.test(template)) throw new Error('index.html has no <!-- seo:start --> … <!-- seo:end --> block')
  return template.replace(SEO_BLOCK, () => seoTags(siteUrl, siteName, page))
}

export function sitemapXml(siteUrl: string, paths: string[]): string {
  const urls = paths
    .map((p) => `  <url><loc>${escapeHtml(absoluteUrl(siteUrl, p))}</loc></url>`)
    .join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export function robotsTxt(siteUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl(siteUrl, '/sitemap.xml')}\n`
}
