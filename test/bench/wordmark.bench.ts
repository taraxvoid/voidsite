import { describe, test } from 'vitest'
import { resolveWordmark } from '../../src/lib/wordmark'
import { wordmarkSvg } from './fixtures'

// SiteHeader.astro checks and inlines the configured wordmark on every page
// render. The limit is 64 KB, so cover a typical file and one near the cap.
const FILES = {
    '/src/brand/typical.svg': wordmarkSvg(8),
    '/src/brand/large.svg': wordmarkSvg(64),
}

describe('header wordmark', () => {
    test('inline', async ({ bench }) => {
        await bench('typical (8 glyphs, ~8 KB)', () =>
            resolveWordmark(FILES, '/src/brand/typical.svg'),
        ).run()
        await bench('large (64 glyphs, ~60 KB)', () =>
            resolveWordmark(FILES, '/src/brand/large.svg'),
        ).run()
    })
})
