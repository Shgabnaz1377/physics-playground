import { describe, expect, it } from 'vitest'
import { hash, precacheList, serviceWorkerSource } from '../build/service-worker'

describe('service worker generation', () => {
  it('maps built files to the URLs the site serves, and skips what is not needed offline', () => {
    const list = precacheList([
      'index.html',
      'sim/wave.html',
      'assets/app-abc.js',
      'assets/app-abc.js.map',
      'assets/KaTeX_Main-Regular-x.woff2',
      'assets/KaTeX_Main-Regular-x.woff',
      'assets/KaTeX_Main-Regular-x.ttf',
      'og/wave.jpg',
      'sitemap.xml',
      'robots.txt',
      'sw.js',
      'favicon.svg',
      'sim/wave.html',
    ])
    expect(list).toEqual([
      '/',
      '/assets/KaTeX_Main-Regular-x.woff2',
      '/assets/app-abc.js',
      '/favicon.svg',
      '/sim/wave',
    ])
  })

  it('versions the cache by the file list, so a deploy evicts the old cache', () => {
    const a = serviceWorkerSource(['/', '/assets/a-1.js'])
    const b = serviceWorkerSource(['/', '/assets/a-2.js'])
    const name = (s: string) => /const CACHE = '([^']+)'/.exec(s)![1]
    expect(name(a)).not.toBe(name(b))
    expect(name(a)).toBe(name(serviceWorkerSource(['/', '/assets/a-1.js'])))
    expect(hash('')).toBe((0x811c9dc5).toString(36))
  })

  it('produces valid JavaScript', () => {
    expect(() => new Function(serviceWorkerSource(['/']))).not.toThrow()
  })
})
