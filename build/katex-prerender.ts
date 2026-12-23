import katex from 'katex'

/**
 * Render every `<TexMath expr="…" />` in a Vue template at build time and pass the HTML to the
 * component as a static `html` prop. KaTeX (about 260 kB of JavaScript) then never ships to the
 * browser; only its stylesheet and fonts do. Expressions are static strings authored in this
 * repository, so nothing is lost by rendering them ahead of time.
 */

const TAG = /<TexMath\b([^>]*?)\bexpr="([^"]*)"([^>]*?)\/>/g

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
}

function encodeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function renderTex(expr: string, display: boolean): string {
  return katex.renderToString(expr, { displayMode: display, throwOnError: true, output: 'htmlAndMathml' })
}

/** Rewrite the TexMath tags in one .vue source file. Throws on invalid TeX, failing the build. */
export function prerenderTex(source: string, file = ''): string {
  return source.replace(TAG, (_m, before: string, expr: string, after: string) => {
    const attrs = `${before} ${after}`
    if (/:expr|v-bind/.test(attrs)) throw new Error(`${file}: TexMath expr must be a static string`)
    const display = /(^|\s)display(\s|=|$)/.test(attrs)
    let html: string
    try {
      html = renderTex(decodeEntities(expr), display)
    } catch (err) {
      throw new Error(`${file}: cannot render TeX "${expr}": ${(err as Error).message}`)
    }
    return `<TexMath${before}expr="${expr}" html="${encodeAttr(html)}"${after}/>`
  })
}

export function katexPrerenderPlugin() {
  return {
    name: 'pp-katex-prerender',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (!id.endsWith('.vue') || !code.includes('<TexMath')) return null
      return { code: prerenderTex(code, id), map: null }
    },
  }
}
