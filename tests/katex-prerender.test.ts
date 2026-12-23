import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { prerenderTex } from '../build/katex-prerender'

function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? vueFiles(p) : p.endsWith('.vue') ? [p] : []
  })
}

describe('build-time KaTeX rendering', () => {
  it('adds rendered HTML to inline and display tags and keeps other attributes', () => {
    const out = prerenderTex(`<p>a <TexMath expr="x^2" /> b</p><TexMath display expr="\\frac{a}{b}" />`)
    expect(out).toMatch(/<TexMath expr="x\^2" html="[^"]*katex[^"]*" \/>/)
    expect(out).toMatch(/<TexMath display expr="\\frac\{a\}\{b\}" html="[^"]*katex-display[^"]*" \/>/)
    expect(out).toContain(' b</p>')
  })

  it('decodes entities in the expression and escapes the HTML for the attribute', () => {
    const out = prerenderTex('<TexMath expr="a &lt; b" />')
    const html = /html="([^"]*)"/.exec(out)![1]!
    expect(html).not.toMatch(/[<>"]/)
    expect(html).toContain('&lt;')
  })

  it('fails loudly on invalid TeX instead of shipping an error box', () => {
    expect(() => prerenderTex('<TexMath expr="\\frac{a" />', 'X.vue')).toThrow(/X\.vue/)
  })

  it('renders every expression in the app', () => {
    let count = 0
    for (const file of vueFiles('src')) {
      const src = readFileSync(file, 'utf8')
      const out = prerenderTex(src, file)
      const tags = src.match(/<TexMath\b/g)?.length ?? 0
      expect(out.match(/ html="/g)?.length ?? 0, file).toBe(tags)
      count += tags
    }
    expect(count).toBeGreaterThan(100)
  })
})
