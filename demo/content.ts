import { getDb } from 'emdash/runtime'
import { applySeed } from 'emdash/seed'
import { demoSeed } from './seed'

/** Row in Emdash's options table naming the content that is loaded. */
const MARKER = 'demo:content'

async function fingerprint(value: unknown): Promise<string> {
    const bytes = new TextEncoder().encode(JSON.stringify(value))
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, '0'),
    ).join('')
}

/**
 * Loads demo/seed.ts into the database through the Worker's own binding,
 * unless this exact content is already there. True if it wrote anything.
 *
 * It runs here and not in CI because a token that can write one D1 database
 * can write every one in the account. Needs Emdash's tables, which it
 * creates while answering its first request.
 */
export async function loadDemoContent(): Promise<boolean> {
    const db = await getDb()
    const value = JSON.stringify(await fingerprint(demoSeed))
    const loaded = await db
        .selectFrom('options')
        .select('value')
        .where('name', '=', MARKER)
        .executeTakeFirst()
    if (loaded?.value === value) return false
    await applySeed(db, demoSeed, {
        includeContent: true,
        onConflict: 'update',
    })
    await db
        .insertInto('options')
        .values({ name: MARKER, value })
        .onConflict((oc) => oc.column('name').doUpdateSet({ value }))
        .execute()
    return true
}
