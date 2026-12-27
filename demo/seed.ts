import type { SeedFile } from 'emdash/seed'
import template from '../seed/seed.json'

let keys = 0
const block = (style: 'normal' | 'h2', text: string) => {
    const _key = `demo${keys++}`
    return {
        _type: 'block',
        style,
        children: [{ _type: 'span', text, _key: `${_key}s` }],
        _key,
    }
}
const p = (text: string) => block('normal', text)
const h2 = (text: string) => block('h2', text)

/**
 * The demo's content, on the template's own collections and taxonomies, so the
 * demo always shows the current content model. demo/content.ts loads it.
 */
export const demoSeed = {
    ...template,
    settings: {
        title: 'The Imaginary Bakery',
        tagline: 'Bread nobody has ever tasted, from an oven that is not there',
    },
    taxonomies: template.taxonomies.map((taxonomy) => ({
        ...taxonomy,
        terms:
            taxonomy.name === 'category'
                ? [{ slug: 'news', label: 'News' }]
                : [{ slug: 'bread', label: 'Bread' }],
    })),
    content: {
        pages: [
            {
                id: 'about',
                slug: 'about',
                status: 'published',
                data: {
                    title: 'About the bakery',
                    content: [
                        p(
                            'The Imaginary Bakery does not exist. It has no address, no opening hours and no bread. It is here so you can see what a small business site built from the voidsite template looks like.',
                        ),
                        h2('What is real'),
                        p(
                            'The site is. It is built from the current version of the template, with the same pages, theme and legal texts you get in your own copy.',
                        ),
                    ],
                },
            },
        ],
        posts: [
            {
                id: 'opening',
                slug: 'we-are-not-open',
                status: 'published',
                data: {
                    title: 'We are not open',
                    excerpt:
                        'Our first loaf is ready, in the sense that we made it up.',
                    content: [
                        p(
                            'After months of not renovating, The Imaginary Bakery is not opening its doors. There are no doors.',
                        ),
                        h2('What is on the shelf'),
                        p(
                            'A rye loaf, a tray of cardamom buns and a seeded sourdough, all of them made up.',
                        ),
                    ],
                },
                taxonomies: { category: ['news'], tag: ['bread'] },
            },
            {
                id: 'sourdough',
                slug: 'the-starter-has-a-name',
                status: 'published',
                data: {
                    title: 'The sourdough starter has a name',
                    excerpt: 'It is called Placeholder, and it is doing well.',
                    content: [
                        p(
                            'Placeholder is fed twice a day with flour that does not exist. It has doubled in size every time, which is easy when you start from nothing.',
                        ),
                    ],
                },
                taxonomies: { category: ['news'], tag: ['bread'] },
            },
        ],
    },
} as unknown as SeedFile
