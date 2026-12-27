import { expect, test } from '@playwright/test'

// Emdash's MCP server edits the site's content, so it must refuse anyone
// without a token. The signed-in half (an admin session is no token either,
// and a token's scopes hold) is in editor-storage.spec.ts.
const MCP = '/_emdash/api/mcp'
const body = { jsonrpc: '2.0', id: 1, method: 'tools/list' }
const Accept = 'application/json, text/event-stream'

for (const [who, headers] of [
    ['no token', { Accept }],
    ['a made-up token', { Accept, Authorization: 'Bearer ec_pat_nope' }],
] as const) {
    test(`the MCP endpoint refuses ${who}`, async ({ request }) => {
        const res = await request.post(MCP, {
            data: body,
            headers,
            maxRedirects: 0,
        })
        expect(res.status()).toBe(401)
        expect(res.headers()['www-authenticate']).toContain(
            '/.well-known/oauth-protected-resource',
        )
        expect(await res.text()).not.toContain('content_create')
    })
}
