import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import {
    checkAnswers,
    defaultsFor,
    initSite,
    nextSteps,
    parseDomain,
    SITE_FILES,
    type SiteAnswers,
    type SiteFiles,
    slugFor,
} from '../../src/lib/init-site'
import { findPlaceholders } from '../../src/lib/placeholders'

const answers: SiteAnswers = {
    domain: 'mysite.org',
    name: "Sam's Site",
    description: 'A $& of \\ things.',
    entity: 'Sam Doe',
    jurisdiction: 'the State of Nebraska, USA',
    ...defaultsFor('mysite.org'),
}

const files = Object.fromEntries(
    SITE_FILES.map((path) => [path, readFileSync(path, 'utf8')]),
) as SiteFiles
// These tests ship with every copy of the template, and a copy that is set
// up has no placeholders left to fill.
const isTemplate = files['src/site.config.ts'].includes("'Example, LLC'")

describe('parseDomain', () => {
    test.each([
        ['mysite.org', 'mysite.org'],
        [' https://MySite.org/ ', 'mysite.org'],
        ['a.b.co.uk', 'a.b.co.uk'],
    ])('%s', (input, domain) => {
        expect(parseDomain(input)).toBe(domain)
    })

    test.each([
        '',
        'mysite',
        'my site.org',
        'mysite.org/path',
        '-a.org',
        'a..b',
    ])('refuses "%s"', (input) => {
        expect(() => parseDomain(input)).toThrow('is not a domain')
    })
})

test('slugFor makes a resource name that leaves room for suffixes', () => {
    expect(slugFor('mysite.org')).toBe('mysite-org')
    const long = slugFor(`${'a'.repeat(39)}.org`)
    expect(long).toBe('a'.repeat(39))
})

describe('checkAnswers', () => {
    test('accepts complete answers', () => {
        expect(checkAnswers(answers)).toEqual([])
    })

    test('lists every problem', () => {
        expect(
            checkAnswers({
                ...answers,
                name: ' ',
                entity: 'a\nb',
                mailFrom: 'nope',
                slug: 'Bad_Slug',
            }),
        ).toEqual([
            'name is empty',
            'entity has a line break',
            'mailFrom is not an email address: nope',
            'slug must be 3 to 40 lowercase letters, digits and hyphens: Bad_Slug',
        ])
    })
})

describe.skipIf(!isTemplate)('initSite on the template', () => {
    // In a function, because a skipped describe still runs its body.
    const init = () => initSite(files, answers, '2026-12-24')

    test('fills the site config, quoting what people type', () => {
        const config = init()['src/site.config.ts']
        expect(config).toContain("name: 'Sam\\'s Site'")
        expect(config).toContain("description: 'A $& of \\\\ things.'")
        expect(config).toContain("url: 'https://mysite.org'")
        expect(config).toContain("mailFrom: 'site@mysite.org'")
        expect(config).toContain("updated: '2026-12-24'")
    })

    test('names the Worker and both sets of resources', () => {
        const out = init()
        const wrangler = JSON.parse(
            out['wrangler.jsonc'].replace(/^\s*\/\/.*$/gm, ''),
        )
        expect(wrangler.name).toBe('mysite-org')
        expect(wrangler.vars.EMDASH_SITE_URL).toBe('https://mysite.org')
        expect(wrangler.vars.TURNSTILE_HOSTNAMES).toBe('mysite.org')
        expect(wrangler.d1_databases[0].database_name).toBe('mysite-org')
        expect(wrangler.r2_buckets[0].bucket_name).toBe('mysite-org-media')
        const { preview } = wrangler.env
        for (const block of [preview, preview.previews]) {
            expect(block.d1_databases[0].database_name).toBe(
                'mysite-org-preview',
            )
            expect(block.r2_buckets[0].bucket_name).toBe(
                'mysite-org-media-preview',
            )
        }
        expect(JSON.parse(out['package.json']).name).toBe('mysite-org')
    })

    test('leaves only the preview ids for the deploy gate to flag', () => {
        const out = init()
        expect(
            findPlaceholders({
                'src/site.config.ts': out['src/site.config.ts'],
                'wrangler.jsonc': out['wrangler.jsonc'],
            }),
        ).toEqual(['wrangler.jsonc: still has "REPLACE-WITH"'])
    })

    test('refuses to run twice', () => {
        expect(() => initSite(init(), answers, '2026-12-24')).toThrow(
            'Is this site already set up?',
        )
    })
})

test('nextSteps names the resources to create', () => {
    const steps = nextSteps(answers)
    expect(steps).toContain('d1 create mysite-org-preview')
    expect(steps).toContain('kv namespace create mysite-org-preview-rate-limit')
    // CI's deploy token can't look up the production KV namespaces.
    expect(steps).toContain('mysite-org-session')
    expect(steps).toContain('mysite-org-rate-limit')
    expect(steps).toContain('kv namespace list')
    expect(steps).toContain('Onboard mysite.org')
    // A repository secret is readable by every PR job.
    expect(steps).not.toContain('gh secret set CLOUDFLARE_API_TOKEN')
    expect(steps).toContain('PREVIEW_EMDASH_ENCRYPTION_KEY --env preview')
})
