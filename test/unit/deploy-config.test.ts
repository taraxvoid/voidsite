import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { siteConfig } from '../../src/site.config'

const { cloudflareEmail, emdash } = vi.hoisted(() => ({
    cloudflareEmail: vi.fn(() => 'email-plugin'),
    emdash: vi.fn(() => 'emdash-integration'),
}))
vi.mock('@emdash-cms/cloudflare/plugins', () => ({ cloudflareEmail }))
vi.mock('emdash/astro', () => ({ default: emdash }))
vi.mock('@astrojs/cloudflare', () => ({ default: () => 'adapter' }))
vi.mock('@astrojs/react', () => ({ default: () => 'react' }))

// wrangler.jsonc has only whole-line comments, so stripping those is enough
// to parse it without a JSONC dependency.
const wrangler = JSON.parse(
    readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, ''),
)

type Binding = Record<string, string>

const { preview } = wrangler.env
const previewBlocks = [
    ['env.preview', preview],
    ['env.preview.previews', preview.previews],
]

describe('wrangler.jsonc', () => {
    test.each(previewBlocks)(
        '%s sends no contact mail: no Turnstile hostnames, so every submission is refused',
        (_, config) => {
            expect(config.vars.TURNSTILE_HOSTNAMES).toBe('')
        },
    )

    // A token that can upload Previews can deploy the Worker they belong to.
    test('previews stay off the production Worker', () => {
        expect(wrangler.previews).toBeUndefined()
        expect(wrangler.preview_urls).toBe(false)
        expect(preview.previews).toBeDefined()
        expect(preview.name).not.toBe(wrangler.name)
    })

    test('the preview Worker takes no production routes or crons', () => {
        expect(preview.routes).toEqual([])
        expect(preview.triggers.crons).toEqual([])
    })

    test.each(previewBlocks)('%s binds nothing of production', (_, config) => {
        const names = (c: typeof wrangler) => [
            ...c.d1_databases.map((d: Binding) => d.database_name),
            ...c.r2_buckets.map((b: Binding) => b.bucket_name),
        ]
        const ids = (c: typeof wrangler) =>
            [...c.d1_databases, ...c.kv_namespaces]
                .map((b: Binding) => b.database_id ?? b.id)
                .filter(Boolean)
        const production = [...names(wrangler), ...ids(wrangler)]
        for (const value of [...names(config), ...ids(config)]) {
            expect(production).not.toContain(value)
        }
        // Without an id, wrangler would look the resource up or create it.
        expect(ids(config)).toHaveLength(3)
    })

    // The Astro adapter adds an unlisted SESSION at build time, where its id
    // can't be pinned, and the deploy token can't look it up.
    test('production lists every KV namespace, so each can be pinned', () => {
        const bindings = (c: typeof wrangler) =>
            c.kv_namespaces.map((kv: Binding) => kv.binding).sort()
        expect(bindings(wrangler)).toEqual(['RATE_LIMIT', 'SESSION'])
        expect(bindings(wrangler)).toEqual(bindings(preview))
    })

    test('production allows a Turnstile hostname', () => {
        expect(wrangler.vars.TURNSTILE_HOSTNAMES).not.toBe('')
    })

    test.each([['production', wrangler], ...previewBlocks])(
        '%s binds the EMAIL send_email binding',
        (_, config) => {
            expect(config.send_email).toEqual([{ name: 'EMAIL' }])
        },
    )
})

describe('ci.yml', () => {
    const ci = readFileSync('.github/workflows/ci.yml', 'utf8')
    // The text of each job, by its key.
    const jobs = Object.fromEntries(
        ci
            .slice(ci.indexOf('\njobs:\n'))
            .split(/^ {2}(?=[\w-]+:$)/m)
            .slice(1)
            .map((job) => [job.slice(0, job.indexOf(':')), job]),
    )

    test.each(['preview', 'preview-cleanup'])(
        '%s reads the preview environment and targets its Worker',
        (name) => {
            expect(jobs[name]).toMatch(/^ {4}environment: preview$/m)
            expect(jobs[name]).toContain('actions/cloudflare-preview@')
            expect(jobs[name]).toMatch(/^ {10}env: preview$/m)
        },
    )

    test('preview builds the preview environment', () => {
        expect(jobs.preview).toMatch(/^ {10}CLOUDFLARE_ENV: preview$/m)
    })

    test('no other job but the prod deploy reads the Cloudflare token', () => {
        const readers = Object.keys(jobs).filter((name) =>
            jobs[name]?.includes('secrets.CLOUDFLARE_API_TOKEN'),
        )
        expect(readers).toEqual(['preview', 'preview-cleanup', 'deploy'])
        expect(jobs.deploy).toMatch(/^ {4}environment: prod$/m)
    })
})

describe('astro.config.mjs', () => {
    beforeEach(() => {
        vi.resetModules()
        cloudflareEmail.mockClear()
        emdash.mockClear()
    })

    test('configures the Emdash email provider with the shared sender and reply-to', async () => {
        await import('../../astro.config.mjs')
        expect(cloudflareEmail).toHaveBeenCalledWith({
            from: { email: siteConfig.mailFrom, name: siteConfig.name },
            replyTo: siteConfig.contactEmail,
        })
        expect(emdash).toHaveBeenCalledWith(
            expect.objectContaining({
                plugins: expect.arrayContaining(['email-plugin']),
            }),
        )
    })

    test('states whether the MCP endpoint is served, instead of taking the default', async () => {
        await import('../../astro.config.mjs')
        expect(emdash).toHaveBeenCalledWith(
            expect.objectContaining({ mcp: expect.any(Boolean) }),
        )
    })
})
