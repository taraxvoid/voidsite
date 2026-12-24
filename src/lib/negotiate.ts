/**
 * Content negotiation for `Accept: text/markdown`. Pure. A content page
 * answers `markdownResponse` when `prefersMarkdown`, and otherwise sets
 * `Vary: Accept` on its HTML, so caches keep the two apart.
 */

/** The part of `Astro.cache` used here. */
interface RouteCache {
    enabled: boolean
    set(input: false): void
}

interface MediaRange {
    type: string
    q: number
    index: number
}

function parseAccept(header: string): MediaRange[] {
    return header.split(',').map((part, index) => {
        const [type, ...params] = part.split(';').map((s) => s.trim())
        const weight = params.find((p) => /^q\s*=/i.test(p))
        const q = weight ? Number(weight.split('=')[1]) : 1
        return {
            type: (type ?? '').toLowerCase(),
            // A malformed weight counts as "not acceptable".
            q: q >= 0 && q <= 1 ? q : 0,
            index,
        }
    })
}

/**
 * True when the request names `text/markdown` and does not rank HTML above
 * it. Wildcards never ask for markdown, so browsers, curl and crawlers that
 * send no preference keep getting HTML. On equal weights the type listed
 * first wins, as in Cloudflare's own negotiation.
 */
export function prefersMarkdown(accept: string | null): boolean {
    if (!accept) return false
    const ranges = parseAccept(accept)
    const find = (type: string) => ranges.find((r) => r.type === type)
    const markdown = find('text/markdown')
    if (!markdown || markdown.q === 0) return false
    const html = find('text/html')
    if (html) {
        return (
            markdown.q > html.q ||
            (markdown.q === html.q && markdown.index < html.index)
        )
    }
    // HTML is only covered by a wildcard: the named type wins a tie.
    const wildcard = find('text/*') ?? find('*/*')
    return markdown.q >= (wildcard?.q ?? 0)
}

/**
 * The markdown representation of a page. `private` keeps it out of shared
 * caches: Cloudflare's cache ignores `Vary: Accept`, so a zone with a
 * "cache everything" rule could otherwise hand markdown to browsers. Pass
 * `Astro.cache` so Astro's own route cache, keyed by URL, skips it too.
 */
export function markdownResponse(body: string, cache?: RouteCache): Response {
    if (cache?.enabled) cache.set(false)
    return new Response(body, {
        headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            Vary: 'Accept',
            'Cache-Control': 'private, no-cache',
        },
    })
}
