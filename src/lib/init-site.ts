/**
 * Fills the template's placeholders for a new site (scripts/init-site.ts).
 * Pure: takes file texts, returns new ones.
 */

export interface SiteAnswers {
    /** Bare production host, e.g. 'example.org'. */
    domain: string
    name: string
    description: string
    /** Who runs the site, as named in the legal pages. */
    entity: string
    jurisdiction: string
    contactEmail: string
    privacyEmail: string
    mailFrom: string
    /** Worker, D1 and R2 name. */
    slug: string
}

export const SITE_FILES = [
    'src/site.config.ts',
    'wrangler.jsonc',
    'package.json',
] as const

export type SiteFiles = Record<(typeof SITE_FILES)[number], string>

const LABEL = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?'
const DOMAIN = new RegExp(`^(?:${LABEL}\\.)+${LABEL}$`)

/** The bare host from what someone types: a domain, or its URL. */
export function parseDomain(input: string): string {
    const domain = input
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/$/, '')
    if (domain.length > 253 || !DOMAIN.test(domain)) {
        throw new Error(
            `"${input}" is not a domain. Use a bare one, like mysite.org`,
        )
    }
    return domain
}

/**
 * A name for the Worker, D1 database and R2 buckets. Kept to 40 characters:
 * the longest suffix added (`-preview-rate-limit`) has to fit a 63-character
 * limit, and preview URLs put the branch in the same label.
 */
export function slugFor(domain: string): string {
    return domain.replaceAll('.', '-').slice(0, 40).replace(/-+$/, '')
}

/** The answers that follow from the domain, unless given. */
export function defaultsFor(domain: string) {
    return {
        contactEmail: `hello@${domain}`,
        privacyEmail: `privacy@${domain}`,
        mailFrom: `site@${domain}`,
        slug: slugFor(domain),
    }
}

/** What is wrong with the answers, one line each. */
export function checkAnswers(answers: SiteAnswers): string[] {
    const problems: string[] = []
    for (const [key, value] of Object.entries(answers)) {
        if (!value.trim()) problems.push(`${key} is empty`)
        if (/[\r\n]/.test(value)) problems.push(`${key} has a line break`)
    }
    for (const key of ['contactEmail', 'privacyEmail', 'mailFrom'] as const) {
        if (answers[key] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answers[key])) {
            problems.push(`${key} is not an email address: ${answers[key]}`)
        }
    }
    if (
        answers.slug &&
        !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(answers.slug)
    ) {
        problems.push(
            `slug must be 3 to 40 lowercase letters, digits and hyphens: ${answers.slug}`,
        )
    }
    return problems
}

const quoted = (value: string) =>
    `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`

/**
 * Replaces each `from` with its `to`. Every `from` must be there exactly
 * `times` times (once unless given), so running on a site that is already set
 * up changes nothing.
 */
function replaceAllOnce(
    path: string,
    text: string,
    changes: readonly (readonly [from: string, to: string, times?: number])[],
): string {
    let out = text
    for (const [from, to, times = 1] of changes) {
        const count = out.split(from).length - 1
        if (count !== times) {
            throw new Error(
                `${path}: expected the template's ${from} ${times} time(s), found it ${count} times. Is this site already set up?`,
            )
        }
        out = out.replaceAll(from, () => to)
    }
    return out
}

export function initSite(
    files: SiteFiles,
    answers: SiteAnswers,
    today: string,
): SiteFiles {
    const { domain, slug } = answers
    const config = files['src/site.config.ts']
    const reviewed = config.match(/updated: '\d{4}-\d{2}-\d{2}'/)?.[0]
    return {
        'src/site.config.ts': replaceAllOnce('src/site.config.ts', config, [
            [`name: 'Chantilly'`, `name: ${quoted(answers.name)}`],
            [
                `description: 'A content site built with Astro and Emdash.'`,
                `description: ${quoted(answers.description)}`,
            ],
            [`url: 'https://example.com'`, `url: 'https://${domain}'`],
            [`entity: 'Example, LLC'`, `entity: ${quoted(answers.entity)}`],
            [
                `contactEmail: 'hello@example.com'`,
                `contactEmail: ${quoted(answers.contactEmail)}`,
            ],
            [
                `privacyEmail: 'privacy@example.com'`,
                `privacyEmail: ${quoted(answers.privacyEmail)}`,
            ],
            [
                `mailFrom: 'site@example.com'`,
                `mailFrom: ${quoted(answers.mailFrom)}`,
            ],
            [
                `jurisdiction: 'your jurisdiction'`,
                `jurisdiction: ${quoted(answers.jurisdiction)}`,
            ],
            ...(reviewed ? [[reviewed, `updated: '${today}'`] as const] : []),
        ]),
        'wrangler.jsonc': replaceAllOnce(
            'wrangler.jsonc',
            files['wrangler.jsonc'],
            [
                [`"name": "voidsite"`, `"name": "${slug}"`],
                [
                    `"EMDASH_SITE_URL": "https://example.com"`,
                    `"EMDASH_SITE_URL": "https://${domain}"`,
                ],
                [
                    `"TURNSTILE_HOSTNAMES": "example.com"`,
                    `"TURNSTILE_HOSTNAMES": "${domain}"`,
                ],
                [`"database_name": "voidsite"`, `"database_name": "${slug}"`],
                [
                    `"database_name": "voidsite-preview"`,
                    `"database_name": "${slug}-preview"`,
                    2, // env.preview and its previews block
                ],
                [
                    `"bucket_name": "voidsite-media"`,
                    `"bucket_name": "${slug}-media"`,
                ],
                [
                    `"bucket_name": "voidsite-media-preview"`,
                    `"bucket_name": "${slug}-media-preview"`,
                    2,
                ],
            ],
        ),
        'package.json': replaceAllOnce('package.json', files['package.json'], [
            [`"name": "voidsite"`, `"name": "${slug}"`],
        ]),
    }
}

/** The steps left, which need a Cloudflare or GitHub account. */
export function nextSteps({ slug, mailFrom }: SiteAnswers): string {
    return `Next, these need your accounts, so run them yourself:

  aube exec wrangler login
  aube exec wrangler d1 create ${slug}-preview
  aube exec wrangler kv namespace create ${slug}-preview-session
  aube exec wrangler kv namespace create ${slug}-preview-rate-limit
  aube exec wrangler r2 bucket create ${slug}-media
  aube exec wrangler r2 bucket create ${slug}-media-preview

Copy the three ids into "env.preview" in wrangler.jsonc, over the REPLACE-WITH
values. Each goes in twice: in the block itself and in its "previews".

Create both Workers, so each can get a deploy token of its own:

  aube run build
  aube exec wrangler deploy
  CLOUDFLARE_ENV=preview aube run build
  aube exec wrangler deploy --env preview

The first deploy creates the production database and KV namespaces and writes
their ids into wrangler.jsonc. Check that the top-level SESSION and RATE_LIMIT
have an "id" and DB a "database_id", and commit them: CI's deploy token can't
look KV namespaces up. If a KV id is missing, find ${slug}-session and
${slug}-rate-limit with:

  aube exec wrangler kv namespace list

Set the Worker's encryption key (a new one, not the one in .env):

  aube exec emdash secrets generate
  aube exec wrangler secret put EMDASH_ENCRYPTION_KEY

Add the Cloudflare account and the prod and preview tokens to voidflow.config.ts
(README step 6), push to main, then:

  aube exec voidflow apply rulesets   # only main can use the prod environment
  aube exec voidflow apply tokens     # one token per Worker, in its environment
  gh secret set PREVIEW_EMDASH_ENCRYPTION_KEY --env preview

Don't add CLOUDFLARE_API_TOKEN as a repository secret: every PR job could read it.

Onboard ${mailFrom.split('@')[1]} with Cloudflare Email Sending, or no sign-in link arrives.
README.md, "Use this template", has the details and the optional steps.`
}
