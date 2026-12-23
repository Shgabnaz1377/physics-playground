import { describe, expect, it } from 'vitest'
import { escapeHtml, jsonLdScript, renderPage, robotsTxt, sitemapXml } from '../build/pages'
import { allPages } from '../build/vite-plugin-pages'
import { simMeta } from '@/sims/meta'
import { sims } from '@/sims/registry'

const template = `<html><head>
<!-- seo:start -->
<title>x</title>
<!-- seo:end -->
</head><body></body></html>`

describe('static page generation', () => {
  it('escapes text that lands in attributes', () => {
    expect(escapeHtml(`a "b" <c> & 'd'`)).toBe('a &quot;b&quot; &lt;c&gt; &amp; &#39;d&#39;')
  })

  it('replaces the seo block with per-page tags and keeps the rest of the document', () => {
    const html = renderPage(template, 'https://example.org/', 'Site', {
      path: '/sim/wave',
      title: 'Wave & co',
      description: 'Says "hi"',
      image: '/og/wave.jpg',
      imageAlt: 'alt',
    })
    expect(html).toContain('<title>Wave &amp; co</title>')
    expect(html).toContain('<link rel="canonical" href="https://example.org/sim/wave" />')
    expect(html).toContain('<meta property="og:image" content="https://example.org/og/wave.jpg" />')
    expect(html).toContain('content="Says &quot;hi&quot;"')
    expect(html).not.toContain('<title>x</title>')
    expect(html.startsWith('<html><head>')).toBe(true)
    expect(html.endsWith('</head><body></body></html>')).toBe(true)
  })

  it('writes structured data that cannot close its script element early', () => {
    const tag = jsonLdScript({ name: 'a </script><b> \u2028' })
    expect(tag.match(/<\/script>/g)).toHaveLength(1)
    const json = tag.slice(tag.indexOf('>') + 1, tag.lastIndexOf('<'))
    expect(JSON.parse(json)).toEqual({ name: 'a </script><b> \u2028' })
  })

  it('describes every simulation page as a free interactive learning resource', () => {
    for (const page of allPages().slice(1)) {
      const ld = page.jsonLd as Record<string, unknown>
      expect(ld['@type']).toBe('LearningResource')
      expect(ld.url).toBe(`https://physics-playground-shabnaz.vercel.app${page.path}`)
      expect(ld.isAccessibleForFree).toBe(true)
      expect(renderPage(template, 'https://e.org', 'S', page)).toContain('application/ld+json')
    }
    expect(allPages()[0]!.jsonLd!['@type']).toBe('WebSite')
  })

  it('refuses a template without the seo block', () => {
    expect(() => renderPage('<html></html>', 'https://e.org', 'S', allPages()[0]!)).toThrow(/seo:start/)
  })

  it('has one page per simulation plus the gallery, with unique paths', () => {
    const pages = allPages()
    expect(pages.map((p) => p.path)).toEqual(['/', ...simMeta.map((s) => `/sim/${s.slug}`)])
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length)
  })

  it('writes a sitemap and robots.txt that point at the site', () => {
    const xml = sitemapXml('https://e.org', ['/', '/sim/a'])
    expect(xml).toContain('<loc>https://e.org/</loc>')
    expect(xml).toContain('<loc>https://e.org/sim/a</loc>')
    expect(robotsTxt('https://e.org')).toContain('Sitemap: https://e.org/sitemap.xml')
  })

  it('registers a component for every simulation in the metadata', () => {
    expect(sims.map((s) => s.slug)).toEqual(simMeta.map((s) => s.slug))
    for (const s of sims) {
      expect(typeof s.load).toBe('function')
      expect(typeof s.thumb).toBe('function')
    }
  })
})
