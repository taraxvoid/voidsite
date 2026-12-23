import { describe, test } from 'vitest'
import { contextIdentity } from '../../src/lib/discovery'
import {
    businessSchema,
    faqSchema,
    type SiteIdentity,
    toJsonLdScript,
} from '../../src/lib/structured-data'
import {
    EMPTY_IDENTITY,
    FULL_IDENTITY,
    MULTI_CONTEXT,
    SINGLE_CONTEXT,
} from './fixtures'

// Base.astro builds and serializes this JSON-LD on every page render.
function pageJsonLd(
    site: SiteIdentity,
    contexts: typeof SINGLE_CONTEXT,
    extra: unknown[] = [],
) {
    const structuredData = [
        businessSchema(contextIdentity(site, contexts[0], contexts)),
        ...extra.filter(Boolean),
    ]
    return structuredData.map(toJsonLdScript)
}

const FAQ = faqSchema(
    Array.from({ length: 15 }, (_, i) => ({
        question: `How does question ${i + 1} work?`,
        answer: `A full answer for question ${i + 1}, a few sentences long, with a <b>bit</b> of markup to escape.`,
    })),
)

describe('page JSON-LD', () => {
    test('business schema', async ({ bench }) => {
        await bench('template defaults (empty fields)', () =>
            pageJsonLd(EMPTY_IDENTITY, SINGLE_CONTEXT),
        ).run()
        await bench('full business, single context', () =>
            pageJsonLd(FULL_IDENTITY, SINGLE_CONTEXT),
        ).run()
        await bench('full business, five contexts', () =>
            pageJsonLd(FULL_IDENTITY, MULTI_CONTEXT),
        ).run()
    })

    test('page with FAQ', async ({ bench }) => {
        await bench('full business + 15-question FAQ', () =>
            pageJsonLd(FULL_IDENTITY, SINGLE_CONTEXT, [FAQ]),
        ).run()
    })
})
