import type { Plugin } from 'vite'
import { simMeta, SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from '../src/sims/meta.ts'
import { renderPage, robotsTxt, sitemapXml, type PageMeta } from './pages.ts'

export function allPages(): PageMeta[] {
  return [
    {
      path: '/',
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      image: '/og/home.jpg',
      imageAlt: 'Gallery of live physics simulations',
    },
    ...simMeta.map((s) => ({
      path: `/sim/${s.slug}`,
      title: `${s.title} · ${SITE_TITLE}`,
      description: s.tagline,
      image: `/og/${s.slug}.jpg`,
      imageAlt: `${s.title} simulation`,
    })),
  ]
}

/**
 * After the build, write one HTML file per route (dist/sim/<slug>.html) with that page's
 * meta tags, plus sitemap.xml and robots.txt. Static hosts serve these files before falling back
 * to the SPA rewrite, so link previews and crawlers see the right title and image.
 */
export function pagesPlugin(): Plugin {
  return {
    name: 'pp-static-pages',
    apply: 'build',
    // index.html only appears in the bundle once Vite's own HTML plugin has run.
    enforce: 'post',
    generateBundle(_options, bundle) {
      const index = bundle['index.html']
      if (!index || index.type !== 'asset') return
      const template = String(index.source)
      for (const page of allPages()) {
        const html = renderPage(template, SITE_URL, SITE_TITLE, page)
        if (page.path === '/') index.source = html
        else this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}.html`, source: html })
      }
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(SITE_URL, allPages().map((p) => p.path)) })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(SITE_URL) })
    },
  }
}
