import type { APIContext } from 'astro'
import { describe, test } from 'vitest'
import type { SiteContext } from '../../src/lib/context'
import { fixedPaths, sitemapPlan, urlsetXml } from '../../src/lib/discovery'
import { GET as llms } from '../../src/pages/llms.txt'
import { GET as robots } from '../../src/pages/robots.txt'
import { MULTI_CONTEXT, SINGLE_CONTEXT } from './fixtures'

// The discovery routes crawlers and AI agents fetch, called directly as in
// test/pages/routes.test.ts: only `url` and the middleware's `locals` are read.
const ctx = (origin: string, context: SiteContext, production: boolean) =>
    ({
        url: new URL('/', origin),
        locals: { context, contexts: MULTI_CONTEXT, production },
    }) as unknown as APIContext

const canonical = ctx('https://example.com', SINGLE_CONTEXT[0], true)
const secondary = ctx('https://example.org', MULTI_CONTEXT[1], true)
const quiet = ctx('https://example.net', MULTI_CONTEXT[4], true)

describe('discovery routes', () => {
    test('GET /robots.txt', async ({ bench }) => {
        await bench('indexable context', async () =>
            (await robots(canonical)).text(),
        ).run()
        await bench('non-indexable context', async () =>
            (await robots(quiet)).text(),
        ).run()
    })

    test('GET /llms.txt', async ({ bench }) => {
        await bench('canonical context', async () =>
            (await llms(canonical)).text(),
        ).run()
        await bench('secondary context', async () =>
            (await llms(secondary)).text(),
        ).run()
    })

    // The part of src/pages/sitemap.xml.ts that is this site's own; the
    // canonical context hands off to Emdash's sitemap, which needs a database.
    test('sitemap.xml', async ({ bench }) => {
        await bench('secondary context urlset', () => {
            const plan = sitemapPlan(
                MULTI_CONTEXT[1],
                'https://example.org',
                fixedPaths({
                    contact: true,
                    newsletter: true,
                    doNotSell: true,
                    subProcessors: true,
                }),
            )
            return plan.kind === 'fixed' ? urlsetXml(plan.urls) : ''
        }).run()
    })
})
