import { buildContexts, type ContextInput } from '../../src/lib/context'
import type { SiteIdentity } from '../../src/lib/structured-data'

// Shared inputs for the benchmarks. Sized like a real small-business site,
// not the empty template defaults, so the per-request work is visible.

export const SITE = { name: 'Chantilly', url: 'https://example.com' }

/** The template's default: no `contexts`, one canonical context. */
export const SINGLE_CONTEXT = buildContexts(SITE, undefined)

const MULTI_INPUTS: ContextInput[] = [
    { id: 'main', host: 'example.com', canonical: true, label: '.com' },
    { id: 'labs', host: 'example.org', name: 'Labs', label: '.org' },
    { id: 'shop', host: 'example.shop', name: 'Shop', label: '.shop' },
    { id: 'events', host: 'example.events', name: 'Events' },
    { id: 'quiet', host: 'example.net', indexable: false },
]

/** A site answering on five hosts (W10 multi-domain contexts). */
export const MULTI_CONTEXT = buildContexts(SITE, MULTI_INPUTS)

/** A business with every JSON-LD field filled in. */
export const FULL_IDENTITY: SiteIdentity = {
    name: 'Chantilly Music School',
    description: 'Lessons, ensembles and recording for every age.',
    url: 'https://example.com',
    contactEmail: 'hello@example.com',
    business: {
        type: 'MusicSchool',
        logo: 'https://example.com/logo.png',
        telephone: '+1 402 555 0100',
        address: {
            streetAddress: '12 Harney Street',
            addressLocality: 'Omaha',
            addressRegion: 'NE',
            postalCode: '68102',
            addressCountry: 'US',
        },
        areaServed: 'Omaha, NE',
        sameAs: [
            'https://www.instagram.com/example',
            'https://www.facebook.com/example',
            'https://www.youtube.com/@example',
            'https://github.com/example',
        ],
        services: Array.from({ length: 12 }, (_, i) => ({
            name: `Service ${i + 1}`,
            description: `What service ${i + 1} covers, in one or two sentences for search engines and agents.`,
        })),
    },
}

/** The template's default identity: every optional field empty. */
export const EMPTY_IDENTITY: SiteIdentity = {
    name: 'Chantilly',
    description: '',
    url: 'https://example.com',
    contactEmail: 'hello@example.com',
    business: {
        type: 'Organization',
        logo: '',
        telephone: '',
        address: {
            streetAddress: '',
            addressLocality: '',
            addressRegion: '',
            postalCode: '',
            addressCountry: '',
        },
        areaServed: '',
        sameAs: [],
        services: [],
    },
}

/**
 * A wordmark as an editor exports it and svgo leaves it: an XML prolog, a
 * comment, a title and one long path per glyph. `glyphs` sets the size
 * (about 0.9 KB each).
 */
export function wordmarkSvg(glyphs: number): string {
    const paths = Array.from({ length: glyphs }, (_, g) => {
        const x = g * 24
        const segments = Array.from(
            { length: 24 },
            (_, s) =>
                `c${(s * 1.37).toFixed(2)} ${(s * -0.83).toFixed(2)} ${(s * 2.11).toFixed(2)} ${(s * 0.47).toFixed(2)} ${(s * 3.05).toFixed(2)} ${(s * -1.19).toFixed(2)}`,
        ).join('')
        return `<path d="M${x} 4.5${segments}z"/>`
    }).join('')
    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: an SVG editor -->
<svg xmlns="http://www.w3.org/2000/svg" width="${glyphs * 24}" height="40" viewBox="0 0 ${glyphs * 24} 40"><title>Layer 1</title><defs><linearGradient id="g"><stop offset="0" stop-color="#DE9917"/><stop offset="1" stop-color="#b0457a"/></linearGradient></defs><g fill-rule="evenodd">${paths}</g><rect x="0" y="36" width="${glyphs * 24}" height="4" fill="url(#g)"/></svg>
`
}
