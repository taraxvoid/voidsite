/**
 * Portable Text to markdown, for pages requested with
 * `Accept: text/markdown` (src/lib/negotiate.ts). Pure.
 *
 * Emdash has a converter of its own (`emdash/client`), but it is made for
 * editing round trips: it does not escape text and writes blocks it doesn't
 * know as JSON comments, which would publish their stored fields. This one
 * mirrors what `<PortableText>` renders and leaves unknown blocks out.
 */

type Json = Record<string, unknown>

const isRecord = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

const records = (value: unknown): Json[] =>
    Array.isArray(value) ? value.filter(isRecord) : []

const str = (value: unknown): string => (typeof value === 'string' ? value : '')

const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:'])

/** An absolute, markdown-safe URL, or '' for one the HTML page wouldn't link. */
function safeUrl(value: unknown, base: string): string {
    const raw = str(value).trim()
    if (!raw || !URL.canParse(raw, base)) return ''
    const url = new URL(raw, base)
    if (!SAFE_SCHEMES.has(url.protocol)) return ''
    return url.href.replace(/[()]/g, (c) => (c === '(' ? '%28' : '%29'))
}

/** Escapes characters that markdown would read as formatting. */
export function escapeMarkdown(text: string): string {
    return (
        text
            .replace(/[\\`*[\]]/g, '\\$&')
            // Underscores inside a word (snake_case) are already literal.
            .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
            .replace(/~(?=~)/g, '\\~')
            .replace(/<(?=[a-z/!?])/gi, '\\<')
            .replace(/&(?=#?\w+;)/g, '\\&')
            // Markers that only count at the start of a line.
            .replace(
                /^(\s*)(#{1,6}(?=\s|$)|[-+](?=\s|$)|>|[-=]+\s*$)/gm,
                '$1\\$2',
            )
            .replace(/^(\s*\d+)([.)])(?=\s|$)/gm, '$1\\$2')
    )
}

// Both take text that is already escaped, so its own backslashes are safe.
const escapePipes = (escaped: string) => escaped.split('|').join('\\|')
const hardBreaks = (escaped: string, indent = '') =>
    escaped.split('\n').join(`\\\n${indent}`)

const oneLine = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim()

/** Backticks one longer than any run inside `code`. */
function fence(code: string, min: number): string {
    const runs = code.match(/`+/g) ?? []
    return '`'.repeat(Math.max(min, ...runs.map((run) => run.length + 1)))
}

function inlineCode(text: string): string {
    if (!text.trim()) return text
    const ticks = fence(text, 1)
    const pad = /^`|`$/.test(text) ? ' ' : ''
    return `${ticks}${pad}${text}${pad}${ticks}`
}

/** Wraps text in a delimiter, keeping outer spaces outside it. */
function wrap(text: string, delimiter: string): string {
    const [, before, inner, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/) ?? []
    return inner ? `${before}${delimiter}${inner}${delimiter}${after}` : text
}

const DELIMITERS: Record<string, string> = {
    strong: '**',
    em: '*',
    'strike-through': '~~',
    strikethrough: '~~',
}

interface Span {
    text: string
    marks: string[]
}

/**
 * Spans to inline markdown. Portable Text marks each span separately, so the
 * mark that covers the longest run is opened first and the rest nest inside:
 * bold text with one italic word stays one bold run.
 */
function renderSpans(spans: Span[], defs: Json[], base: string): string {
    let out = ''
    let i = 0
    while (i < spans.length) {
        const span = spans[i] as Span
        // Nothing inside a code span is formatting, so code goes last.
        const isCode = span.marks.includes('code')
        let mark = ''
        let end = i + 1
        for (const candidate of span.marks) {
            if (candidate === 'code') continue
            let run = i + 1
            while (spans[run]?.marks.includes(candidate)) run++
            if (!mark || run > end) {
                mark = candidate
                end = run
            }
        }
        if (!mark) {
            out += isCode ? inlineCode(span.text) : escapeMarkdown(span.text)
            i++
            continue
        }
        const inner = renderSpans(
            spans.slice(i, end).map((s) => ({
                text: s.text,
                marks: s.marks.filter((m) => m !== mark),
            })),
            defs,
            base,
        )
        const def = defs.find((d) => d._key === mark)
        if (def) {
            const href =
                def._type === 'link' && inner.trim()
                    ? safeUrl(def.href, base)
                    : ''
            out += href ? `[${inner}](${href})` : inner
        } else {
            const delimiter = DELIMITERS[mark]
            out += delimiter ? wrap(inner, delimiter) : inner
        }
        i = end
    }
    return out
}

function renderInline(children: unknown, defs: unknown, base: string): string {
    const spans = records(children)
        .filter((child) => child._type === 'span')
        .map((child) => ({
            text: str(child.text),
            marks: Array.isArray(child.marks) ? child.marks.map(str) : [],
        }))
    return renderSpans(spans, records(defs), base).trim()
}

function link(label: string, url: unknown, base: string): string {
    const href = safeUrl(url, base)
    const text = escapeMarkdown(oneLine(label))
    return href ? `[${text || href}](${href})` : text
}

function image(node: Json, base: string): string {
    const asset = isRecord(node.asset) ? node.asset : {}
    const src = safeUrl(asset.url, base)
    const alt = escapeMarkdown(oneLine(str(node.alt)))
    const caption = escapeMarkdown(oneLine(str(node.caption)))
    let img = src ? `![${alt}](${src})` : alt
    const target = isRecord(node.link) ? node.link.href : node.link
    const href = safeUrl(target, base)
    if (img && href) img = `[${img}](${href})`
    return [img, caption].filter(Boolean).join('\n\n')
}

function table(node: Json, base: string): string {
    const rows = records(node.rows)
    const grid: string[][] = rows.map(() => [])
    rows.forEach((row, y) => {
        let x = 0
        for (const cell of records(row.cells)) {
            while (grid[y]?.[x] !== undefined) x++
            const text = escapePipes(
                oneLine(
                    renderInline(
                        cell.content,
                        [...records(cell.markDefs), ...records(node.markDefs)],
                        base,
                    ),
                ),
            )
            const colspan = Math.max(1, Number(cell.colspan) || 1)
            const rowspan = Math.max(1, Number(cell.rowspan) || 1)
            // Markdown has no spans: text in the first cell, the rest empty.
            for (let dy = 0; dy < rowspan && y + dy < grid.length; dy++) {
                for (let dx = 0; dx < colspan; dx++) {
                    const line = grid[y + dy] as string[]
                    line[x + dx] = dy === 0 && dx === 0 ? text : ''
                }
            }
            x += colspan
        }
    })
    const width = Math.max(0, ...grid.map((row) => row.length))
    if (width === 0) return ''
    const line = (cells: string[]) =>
        `| ${Array.from({ length: width }, (_, x) => cells[x] ?? '').join(' | ')} |`
    // A markdown table must have a header row, so one without gets a blank one.
    const header = node.hasHeaderRow === true ? (grid.shift() ?? []) : []
    return [line(header), `|${' --- |'.repeat(width)}`, ...grid.map(line)].join(
        '\n',
    )
}

const ENTITIES: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
}

// Comments and elements with no readable text (to their end, or the end of
// the block when unclosed), then any other tag.
const HTML_MARKUP =
    /<!--[\s\S]*?(?:-->|$)|<(script|style|template)\b[\s\S]*?(?:<\/\1\s*>|$)|<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi

const HTML_BLOCKS = /^(?:p|div|h[1-6]|ul|ol|li|table|tr|br|section)$/i

/**
 * The readable text of a raw HTML block, one paragraph per block element.
 * One pass that collects the text between markup, so removing one tag can't
 * put another together. What is left is escaped, `<` included.
 */
function htmlText(html: string): string {
    let text = ''
    let end = 0
    for (const match of html.matchAll(HTML_MARKUP)) {
        text += html.slice(end, match.index).replace(/\s+/g, ' ')
        if (HTML_BLOCKS.test(match[2] ?? '')) text += '\n'
        end = match.index + match[0].length
    }
    text += html.slice(end).replace(/\s+/g, ' ')
    return text
        .replace(
            /&(amp|lt|gt|quot|apos|nbsp);/g,
            (_, name) => ENTITIES[name] as string,
        )
        .split('\n')
        .map((paragraph) => escapeMarkdown(paragraph.trim()))
        .filter(Boolean)
        .join('\n\n')
}

const quote = (text: string) =>
    text
        .split('\n')
        .map((l) => (l ? `> ${l}` : '>'))
        .join('\n')

function renderBlock(node: Json, base: string): string {
    switch (node._type) {
        case 'block': {
            const text = renderInline(node.children, node.markDefs, base)
            const heading = str(node.style).match(/^h([1-6])$/)
            if (!text) return ''
            if (heading)
                return `${'#'.repeat(Number(heading[1]))} ${oneLine(text)}`
            // A line break inside a paragraph is a hard break.
            const broken = hardBreaks(text)
            return node.style === 'blockquote' ? quote(broken) : broken
        }
        case 'code': {
            const code = str(node.code)
            if (!code) return ''
            const ticks = fence(code, 3)
            const language = str(node.language).replace(/[^\w+#.-]/g, '')
            return `${ticks}${language}\n${code.replace(/\n$/, '')}\n${ticks}`
        }
        case 'image':
            return image(node, base)
        case 'gallery':
            return records(node.images)
                .map((item) => image(item, base))
                .filter(Boolean)
                .join('\n\n')
        case 'embed':
            return link(str(node.caption), node.url, base)
        case 'file': {
            const name = str(node.url).split('/').pop()?.split('?')[0]
            return link(
                str(node.filename) || name || 'Download',
                node.url,
                base,
            )
        }
        case 'button':
            return link(str(node.text), node.url, base)
        case 'buttons':
            return records(node.buttons)
                .map((button) => link(str(button.text), button.url, base))
                .filter(Boolean)
                .map((item) => `- ${item}`)
                .join('\n')
        case 'pullquote': {
            const lines = [str(node.text), str(node.citation)]
                .map((line) => escapeMarkdown(oneLine(line)))
                .filter(Boolean)
            return quote(lines.join('\n\n'))
        }
        case 'cover':
            return blocksToMarkdown(node.content, base)
        case 'columns':
            return records(node.columns)
                .map((column) => blocksToMarkdown(column.content, base))
                .filter(Boolean)
                .join('\n\n')
        case 'table':
            return table(node, base)
        case 'break':
            return node.style === 'space' ? '' : '---'
        case 'htmlBlock':
            return htmlText(str(node.html))
        default:
            return ''
    }
}

/** Consecutive list blocks as one list, nested by `level`. */
function renderList(items: Json[], base: string): string {
    // One entry per open level: the text its children are indented by, and
    // the last number used there.
    const open: {
        level: number
        indent: string
        kind: string
        count: number
    }[] = []
    const lines: string[] = []
    for (const item of items) {
        const level = Math.max(1, Number(item.level) || 1)
        const kind = str(item.listItem)
        while ((open.at(-1)?.level ?? 0) > level) open.pop()
        let current = open.at(-1)
        if (current?.level !== level) current = undefined
        // A blank line keeps a list of another kind from joining this one.
        if (current && current.kind !== kind) {
            open.pop()
            current = undefined
            if (open.length === 0) lines.push('')
        }
        if (!current) {
            const start = Number(item.listStart)
            current = {
                level,
                indent: '',
                kind,
                count: Number.isInteger(start) && start > 0 ? start - 1 : 0,
            }
            open.push(current)
        }
        current.count++
        const marker = kind === 'number' ? `${current.count}. ` : '- '
        const outer = open
            .slice(0, -1)
            .map((parent) => parent.indent)
            .join('')
        current.indent = ' '.repeat(marker.length)
        const text = hardBreaks(
            renderInline(item.children, item.markDefs, base),
            `${outer}${current.indent}`,
        )
        lines.push(`${outer}${marker}${text}`.trimEnd())
    }
    return lines.join('\n')
}

/**
 * Portable Text blocks as markdown, without a trailing newline. Relative
 * links and image URLs are resolved against `base`, the page's URL.
 */
export function blocksToMarkdown(value: unknown, base: string): string {
    const blocks = records(value)
    const parts: string[] = []
    let i = 0
    while (i < blocks.length) {
        const start = i
        const block = blocks[i] as Json
        const isList = (b?: Json) => b?._type === 'block' && !!b.listItem
        const isQuote = (b?: Json) =>
            b?._type === 'block' && !b.listItem && b.style === 'blockquote'
        if (isList(block)) {
            while (isList(blocks[i])) i++
            parts.push(renderList(blocks.slice(start, i), base))
        } else if (isQuote(block)) {
            // A multi-paragraph quote is stored as consecutive blocks.
            while (isQuote(blocks[i])) i++
            parts.push(
                blocks
                    .slice(start, i)
                    .map((b) => renderBlock(b, base))
                    .filter(Boolean)
                    .join('\n>\n'),
            )
        } else {
            parts.push(renderBlock(block, base))
            i++
        }
    }
    return parts.filter(Boolean).join('\n\n')
}

const DATE = new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
})

export interface Term {
    slug: string
    label: string
}

export interface EntryMarkdown {
    title: string
    content: unknown
    /** The page's URL: links resolve against it. */
    url: string
    publishedAt?: Date | null
    categories?: readonly Term[]
    tags?: readonly Term[]
}

/** A post or page. */
export function entryMarkdown(entry: EntryMarkdown): string {
    const terms = (name: string, path: string, list: readonly Term[] = []) =>
        list.length > 0
            ? `${name}: ${list.map((t) => link(t.label, `${path}/${t.slug}`, entry.url)).join(', ')}`
            : ''
    return `${[
        `# ${escapeMarkdown(oneLine(entry.title))}`,
        entry.publishedAt ? `Published ${DATE.format(entry.publishedAt)}` : '',
        terms('Categories', '/category', entry.categories),
        blocksToMarkdown(entry.content, entry.url),
        terms('Tags', '/tag', entry.tags),
    ]
        .filter(Boolean)
        .join('\n\n')}\n`
}

export interface PostListMarkdown {
    title: string
    description?: string
    url: string
    posts: readonly {
        id: string
        data: { title: string; excerpt?: string | null }
    }[]
    /** Shown when there are no posts. */
    empty: string
    nextCursor?: string
}

/** A page that lists posts: home, all posts, a category or a tag. */
export function postListMarkdown(list: PostListMarkdown): string {
    const items = list.posts.map(({ id, data }) => {
        const excerpt = escapeMarkdown(oneLine(data.excerpt ?? ''))
        const item = link(data.title, `/posts/${id}`, list.url)
        return `- ${item}${excerpt ? `: ${excerpt}` : ''}`
    })
    let next = ''
    if (list.nextCursor) {
        const url = new URL(list.url)
        url.search = ''
        url.searchParams.set('cursor', list.nextCursor)
        next = `[Next page](${url.href})`
    }
    return `${[
        `# ${escapeMarkdown(oneLine(list.title))}`,
        list.description
            ? `> ${escapeMarkdown(oneLine(list.description))}`
            : '',
        items.join('\n') || list.empty,
        next,
    ]
        .filter(Boolean)
        .join('\n\n')}\n`
}
