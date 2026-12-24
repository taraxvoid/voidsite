import { describe, expect, test } from 'vitest'
import {
    blocksToMarkdown,
    entryMarkdown,
    escapeMarkdown,
    postListMarkdown,
} from '../../src/lib/markdown'

const BASE = 'https://example.com/posts/hello'
const md = (...blocks: unknown[]) => blocksToMarkdown(blocks, BASE)
const span = (text: string, ...marks: string[]) => ({
    _type: 'span',
    text,
    marks,
})
const block = (children: unknown, extra: object = {}) => ({
    _type: 'block',
    style: 'normal',
    children: typeof children === 'string' ? [span(children)] : children,
    ...extra,
})
const item = (text: string, listItem: string, level = 1, extra = {}) =>
    block(text, { listItem, level, ...extra })

describe('escapeMarkdown', () => {
    test.each([
        ['2 * 3 * 4', '2 \\* 3 \\* 4'],
        ['[x](y)', '\\[x\\](y)'],
        ['_private and snake_case', '\\_private and snake_case'],
        ['a <b> tag, 1 < 2', 'a \\<b> tag, 1 < 2'],
        ['&amp; & co', '\\&amp; & co'],
        ['# not a heading', '\\# not a heading'],
        ['#hashtag', '#hashtag'],
        ['- not a list', '\\- not a list'],
        ['well-known', 'well-known'],
        ['> not a quote', '\\> not a quote'],
        ['2026. A year', '2026\\. A year'],
        ['~~kept~~', '\\~~kept\\~~'],
        ['C:\\dir', 'C:\\\\dir'],
        ['line\n---', 'line\n\\---'],
    ])('%s', (input, output) => {
        expect(escapeMarkdown(input)).toBe(output)
    })
})

describe('text blocks', () => {
    test('paragraphs, headings and hard breaks', () => {
        expect(
            md(block('One'), block('Two', { style: 'h2' }), block('a\nb')),
        ).toBe('One\n\n## Two\n\na\\\nb')
    })

    test('marks', () => {
        expect(
            md(
                block([
                    span('a '),
                    span('b', 'strong'),
                    span(' '),
                    span('c', 'em'),
                    span(' '),
                    span('d', 'strike-through'),
                    span(' '),
                    span('e_*', 'code'),
                    span(' '),
                    span('f', 'underline'),
                ]),
            ),
        ).toBe('a **b** *c* ~~d~~ `e_*` f')
    })

    test('a run of one mark stays one run, with others nested', () => {
        expect(
            md(
                block([
                    span('all ', 'strong'),
                    span('of', 'em', 'strong'),
                    span(' it', 'strong'),
                ]),
            ),
        ).toBe('**all *of* it**')
    })

    test('spaces stay outside the delimiters', () => {
        expect(md(block([span('a'), span(' b ', 'strong'), span('c')]))).toBe(
            'a **b** c',
        )
    })

    test('code nests inside other marks whatever the order', () => {
        expect(md(block([span('x', 'code', 'strong')]))).toBe('**`x`**')
        expect(md(block([span('x', 'strong', 'code')]))).toBe('**`x`**')
        expect(md(block([span('a`b', 'code')]))).toBe('``a`b``')
    })

    test('links are absolute, and one link over several spans is one link', () => {
        const markDefs = [{ _key: 'l', _type: 'link', href: '/about (us)' }]
        expect(
            md(block([span('see ', 'l'), span('us', 'l', 'em')], { markDefs })),
        ).toBe('[see *us*](https://example.com/about%20%28us%29)')
    })

    test('an unsafe link keeps its text only', () => {
        const markDefs = [
            { _key: 'l', _type: 'link', href: 'javascript:alert(1)' },
        ]
        expect(md(block([span('click', 'l')], { markDefs }))).toBe('click')
    })

    test('consecutive quote blocks are one quote', () => {
        expect(
            md(
                block('a', { style: 'blockquote' }),
                block('b', { style: 'blockquote' }),
            ),
        ).toBe('> a\n>\n> b')
    })

    test('empty paragraphs are dropped', () => {
        expect(md(block('a'), block(''), block('b'))).toBe('a\n\nb')
    })
})

describe('lists', () => {
    test('nested lists indent under their marker and number themselves', () => {
        expect(
            md(
                item('one', 'number'),
                item('sub', 'bullet', 2),
                item('sub two', 'bullet', 2),
                item('two', 'number'),
                item('deep', 'number', 2),
            ),
        ).toBe('1. one\n   - sub\n   - sub two\n2. two\n   1. deep')
    })

    test('a list of another kind starts its own list', () => {
        expect(md(item('a', 'bullet'), item('b', 'number'))).toBe('- a\n\n1. b')
    })

    test('listStart sets the first number', () => {
        expect(
            md(
                item('c', 'number', 1, { listStart: 3 }),
                item('d', 'number', 1, { listStart: 3 }),
            ),
        ).toBe('3. c\n4. d')
    })

    test('a list that starts deep still renders', () => {
        expect(
            md(
                item('a', 'bullet', 3),
                item('b', 'bullet', 3),
                item('c', 'bullet', 1),
            ),
        ).toBe('- a\n- b\n- c')
    })
})

describe('other blocks', () => {
    test('code uses a fence longer than any inside it', () => {
        expect(md({ _type: 'code', code: 'x\n', language: 'ts' })).toBe(
            '```ts\nx\n```',
        )
        expect(md({ _type: 'code', code: '```\ny\n```' })).toBe(
            '````\n```\ny\n```\n````',
        )
    })

    test('images', () => {
        const asset = { _ref: 'k', url: '/_emdash/api/media/file/k.png' }
        const src = 'https://example.com/_emdash/api/media/file/k.png'
        expect(
            md({ _type: 'image', asset, alt: 'A cat', caption: 'Our cat' }),
        ).toBe(`![A cat](${src})\n\nOur cat`)
        expect(md({ _type: 'image', asset, link: { href: '/cats' } })).toBe(
            `[![](${src})](https://example.com/cats)`,
        )
        expect(md({ _type: 'image', asset: { _ref: 'k' }, alt: 'A cat' })).toBe(
            'A cat',
        )
    })

    test('tables, with spans and pipes', () => {
        const cell = (text: string, extra = {}) => ({
            _type: 'tableCell',
            content: [span(text)],
            ...extra,
        })
        expect(
            md({
                _type: 'table',
                hasHeaderRow: true,
                rows: [
                    { cells: [cell('A'), cell('B'), cell('C')] },
                    { cells: [cell('tall', { rowspan: 2 }), cell('x|y')] },
                    { cells: [cell('wide', { colspan: 2 })] },
                ],
            }),
        ).toBe(
            [
                '| A | B | C |',
                '| --- | --- | --- |',
                '| tall | x\\|y |  |',
                '|  | wide |  |',
            ].join('\n'),
        )
        expect(md({ _type: 'table', rows: [{ cells: [cell('only')] }] })).toBe(
            '|  |\n| --- |\n| only |',
        )
        expect(md({ _type: 'table', rows: [] })).toBe('')
    })

    test('layout blocks render their content', () => {
        expect(
            md(
                { _type: 'cover', content: [block('in cover')] },
                {
                    _type: 'columns',
                    columns: [
                        { content: [block('left')] },
                        { content: [block('right')] },
                    ],
                },
            ),
        ).toBe('in cover\n\nleft\n\nright')
    })

    test('buttons, files, embeds, pullquotes and breaks', () => {
        expect(
            md(
                {
                    _type: 'buttons',
                    buttons: [{ text: 'Go', url: '/go' }, { text: 'No link' }],
                },
                { _type: 'file', url: 'https://cdn.example/a/menu.pdf?v=1' },
                { _type: 'embed', url: 'https://youtu.be/abc' },
                { _type: 'break' },
                { _type: 'pullquote', text: 'Wow', citation: 'Sam' },
            ),
        ).toBe(
            [
                '- [Go](https://example.com/go)\n- No link',
                '[menu.pdf](https://cdn.example/a/menu.pdf?v=1)',
                '[https://youtu.be/abc](https://youtu.be/abc)',
                '---',
                '> Wow\n>\n> Sam',
            ].join('\n\n'),
        )
    })

    test('raw HTML is reduced to its text', () => {
        expect(
            md({
                _type: 'htmlBlock',
                html: '<style>p{}</style><p>Hi &amp; <b>bye</b></p><script>x()</script><p>*</p>',
            }),
        ).toBe('Hi & bye\n\n\\*')
    })

    test('raw HTML cannot leave a tag behind', () => {
        const html = (value: string) => md({ _type: 'htmlBlock', html: value })
        expect(html('a <scr<script>x</script>ipt>b')).not.toContain('<script')
        expect(html('&lt;b&gt; is a tag')).toBe('\\<b> is a tag')
        expect(html('kept <!-- never closed <p>gone</p>')).toBe('kept')
        expect(html('kept <script>never closed')).toBe('kept')
    })

    test('a line break in a list item keeps its indent', () => {
        expect(md(item('a\nb', 'number'))).toBe('1. a\\\n   b')
    })

    test('unknown blocks and malformed input are left out, not dumped', () => {
        expect(md({ _type: 'newsletterSignup', secret: 'x' })).toBe('')
        expect(md(null, 'text', 3, { _type: 'image' }, { _type: 'code' })).toBe(
            '',
        )
        expect(blocksToMarkdown(undefined, BASE)).toBe('')
    })
})

describe('documents', () => {
    test('a post has its date and terms', () => {
        expect(
            entryMarkdown({
                title: 'Hello *world*',
                content: [block('Body')],
                url: BASE,
                publishedAt: new Date('2026-12-01T12:00:00Z'),
                categories: [{ slug: 'news', label: 'News' }],
                tags: [
                    { slug: 'a', label: 'A' },
                    { slug: 'b', label: 'B' },
                ],
            }),
        ).toBe(`# Hello \\*world\\*

Published December 1, 2026

Categories: [News](https://example.com/category/news)

Body

Tags: [A](https://example.com/tag/a), [B](https://example.com/tag/b)
`)
    })

    test('a page is its title and content', () => {
        expect(
            entryMarkdown({ title: 'About', content: null, url: BASE }),
        ).toBe('# About\n')
    })

    test('a post list links each post and the next page', () => {
        expect(
            postListMarkdown({
                title: 'Posts',
                url: 'https://example.com/posts?cursor=old&x=1',
                posts: [
                    { id: 'one', data: { title: 'One', excerpt: 'First.' } },
                    { id: 'two', data: { title: 'Two' } },
                ],
                empty: 'No posts yet.',
                nextCursor: 'a b=',
            }),
        ).toBe(`# Posts

- [One](https://example.com/posts/one): First.
- [Two](https://example.com/posts/two)

[Next page](https://example.com/posts?cursor=a+b%3D)
`)
    })

    test('an empty list says so', () => {
        expect(
            postListMarkdown({
                title: 'Posts',
                description: 'All of them',
                url: BASE,
                posts: [],
                empty: 'No posts yet.',
            }),
        ).toBe('# Posts\n\n> All of them\n\nNo posts yet.\n')
    })
})
