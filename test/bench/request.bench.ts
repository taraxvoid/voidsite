import { describe, test } from 'vitest'
import {
    contextOrigin,
    PREVIEW_COOKIE,
    previewCookie,
    resolveContext,
    type SiteContext,
} from '../../src/lib/context'
import { switcherLinks } from '../../src/lib/header'
import { MULTI_CONTEXT, SINGLE_CONTEXT } from './fixtures'

// What src/middleware.ts and SiteHeader.astro do on every request, before
// any content is read: pick the context, its origin and the switcher links.
function handle(
    href: string,
    contexts: readonly SiteContext[],
    cookie?: string,
) {
    const url = new URL(href)
    const resolution = resolveContext(url, contexts, cookie)
    if (resolution.kind === 'redirect') return resolution.location
    const { context, production, setPreviewCookie } = resolution
    return [
        contextOrigin(url, context, production),
        switcherLinks(contexts, context, {
            production,
            pathname: url.pathname,
        }),
        setPreviewCookie
            ? previewCookie(setPreviewCookie, url.protocol === 'https:')
            : '',
    ]
}

describe('request context', () => {
    test('single context', async ({ bench }) => {
        await bench('production host', () =>
            handle('https://example.com/posts/hello-world', SINGLE_CONTEXT),
        ).run()
        await bench('preview host', () =>
            handle(
                'https://pr-12.voidsite.workers.dev/posts/hello-world',
                SINGLE_CONTEXT,
            ),
        ).run()
    })

    test('multi context', async ({ bench }) => {
        await bench('production host', () =>
            handle('https://example.events/category/news', MULTI_CONTEXT),
        ).run()
        await bench('preview host, ?context selects', () =>
            handle(
                'https://pr-12.voidsite.workers.dev/?context=shop',
                MULTI_CONTEXT,
            ),
        ).run()
        await bench(`preview host, ${PREVIEW_COOKIE} cookie`, () =>
            handle(
                'https://pr-12.voidsite.workers.dev/posts/hello-world',
                MULTI_CONTEXT,
                'events',
            ),
        ).run()
        await bench('www redirect', () =>
            handle('https://www.example.org/about?ref=nav', MULTI_CONTEXT),
        ).run()
        await bench('admin on non-canonical host redirects', () =>
            handle('https://example.shop/_emdash/admin', MULTI_CONTEXT),
        ).run()
    })
})
