import { readFileSync } from 'node:fs'
import { validateSeed } from 'emdash/seed'
import { describe, expect, test } from 'vitest'
import { demoSeed } from '../../demo/seed'
import { siteConfig } from '../../demo/site.config'
import { buildContexts, validateContexts } from '../../src/lib/context'

// Both files have only whole-line comments (see deploy-config.test.ts).
const read = (path: string) =>
    JSON.parse(readFileSync(path, 'utf8').replace(/^\s*\/\/.*$/gm, ''))
const wrangler = read('demo/wrangler.jsonc')
const template = read('wrangler.jsonc')

describe('the demo site config', () => {
    test('closes the admin, keeps out of search and labels itself', () => {
        expect(siteConfig.admin).toBe(false)
        expect(siteConfig.contexts.map((c) => c.indexable)).toEqual([false])
        expect(siteConfig.notice.text).toContain('demo')
        expect(siteConfig.notice.link).toMatch(/^https:\/\/github\.com\//)
    })

    test('matches the host in wrangler.jsonc', () => {
        expect(
            validateContexts(buildContexts(siteConfig, siteConfig.contexts), {
                siteUrl: wrangler.vars.EMDASH_SITE_URL,
                customDomains: wrangler.routes.map(
                    (r: { pattern: string }) => r.pattern,
                ),
                declared: true,
            }),
        ).toEqual([])
    })
})

describe('demo/wrangler.jsonc', () => {
    test("shares no Worker, database or bucket with the template's config", () => {
        expect(wrangler.name).not.toBe(template.name)
        expect(wrangler.d1_databases[0].database_name).not.toBe(
            template.d1_databases[0].database_name,
        )
        expect(wrangler.r2_buckets[0].bucket_name).not.toBe(
            template.r2_buckets[0].bucket_name,
        )
    })

    // The deploy token can't create resources or look them up by name.
    test('pins the id of its database and KV namespace', () => {
        expect(wrangler.d1_databases[0].database_id).toBeTruthy()
        expect(wrangler.kv_namespaces[0].id).toBeTruthy()
    })

    test('cannot send mail', () => {
        expect(wrangler.send_email).toBeUndefined()
    })

    test('runs on the same compatibility date as the template', () => {
        expect(wrangler.compatibility_date).toBe(template.compatibility_date)
    })
})

test('the demo content is a valid seed', () => {
    expect(validateSeed(demoSeed).errors).toEqual([])
})
