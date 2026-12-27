import { siteConfig } from '../../demo/site.config'
import { expect, paths, test } from './fixtures'

// The live demo (demo/README.md): only against a demo build or the deployed
// demo. `aube run test:e2e:demo` sets DEMO_E2E.
test.skip(!process.env.DEMO_E2E, 'needs the demo build')

// Emdash answers /_emdash/admin/setup to anyone until a first admin exists,
// and the demo never has one.
for (const path of [
    '/_emdash',
    '/_emdash/admin',
    '/_emdash/admin/setup',
    '/_emdash/api/setup',
    '/%5Femdash/admin/setup',
    '/%5f%65mdash/admin/setup',
    '/%255Femdash/admin/setup',
    '/%25255Femdash/admin/setup',
    '//_emdash/admin/setup',
    '/_emdash/admin/setup?x=1',
]) {
    test(`${path} is closed`, async ({ request, baseURL }) => {
        // By hand: a leading // would otherwise read as a host.
        const url = `${(baseURL as string).replace(/\/$/, '')}${path}`
        for (const method of ['GET', 'POST']) {
            const response = await request.fetch(url, {
                method,
                maxRedirects: 0,
                headers: { origin: new URL(url).origin },
            })
            expect(response.status(), method).toBe(404)
        }
    })
}

for (const path of [...paths, '/posts', '/about', '/no-such-page']) {
    test(`${path} says it is a demo and links the repository`, async ({
        page,
    }) => {
        await page.goto(path)
        const notice = page.getByRole('complementary', { name: 'Site notice' })
        await expect(notice).toContainText(siteConfig.notice.text)
        await expect(notice.getByRole('link')).toHaveAttribute(
            'href',
            siteConfig.notice.link,
        )
    })

    test(`${path} keeps out of search`, async ({ request }) => {
        const response = await request.get(path)
        expect(response.headers()['x-robots-tag']).toBe('noindex')
    })
}

test('has no sitemap or llms.txt', async ({ request }) => {
    expect((await request.get('/sitemap.xml')).status()).toBe(404)
    expect((await request.get('/llms.txt')).status()).toBe(404)
})

test('shows the demo content, without an admin link', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveTitle(siteConfig.name)
    await expect(
        page.getByRole('heading', { name: 'We are not open' }),
    ).toBeVisible()
    await expect(page.locator('a[href*="_emdash"]')).toHaveCount(0)
    await page.getByRole('link', { name: 'About' }).click()
    await expect(
        page.getByRole('heading', { level: 1, name: 'About the bakery' }),
    ).toBeVisible()
})

test('the privacy page mentions no editors or their cookies', async ({
    page,
}) => {
    await page.goto('/privacy')
    const text = await page.locator('main').innerText()
    expect(text).not.toMatch(/editor|astro-session|emdash/i)
    expect(text).toContain('theme')
})

test('the forms are off', async ({ request }) => {
    expect((await request.get('/contact')).status()).toBe(404)
    expect((await request.get('/subscribe')).status()).toBe(404)
})
