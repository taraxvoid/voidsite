import { type SiteConfig, siteConfig as template } from '../src/site.config'

/** The demo's hostname. demo/wrangler.jsonc repeats it (demo.test.ts checks). */
export const DEMO_HOST = 'demo.voidsite.taraxvoid.dev'

const REPO = 'https://github.com/taraxvoid/voidsite'

/**
 * site.config.ts for the live demo: a made-up business on top of the
 * template's own defaults, so a new field shows up here by itself. A demo
 * build uses this file wherever the code imports src/site.config
 * (demo/overlay.ts).
 */
export const siteConfig: SiteConfig = {
    ...template,
    name: 'The Imaginary Bakery',
    description: 'A made-up bakery that shows what a voidsite site looks like.',
    url: `https://${DEMO_HOST}`,
    // One context, only so it can stay out of search: a made-up business must
    // never show up as a real one.
    contexts: [
        { id: 'demo', host: DEMO_HOST, canonical: true, indexable: false },
    ],
    // Nobody signs in to the demo, and Emdash would offer its setup wizard to
    // the first visitor.
    admin: false,
    notice: {
        text: 'This is a demo of voidsite. The bakery is made up.',
        link: REPO,
        linkText: 'Get the template',
    },
    entity: 'The Imaginary Bakery (not a real business)',
    // example.com is reserved: nobody receives mail sent there.
    contactEmail: 'hello@example.com',
    privacyEmail: 'privacy@example.com',
    mailFrom: 'site@example.com',
    feedbackUrl: `${REPO}/issues`,
    legal: {
        ...template.legal,
        jurisdiction: 'a place as made up as the bakery',
    },
    business: { ...template.business, type: 'Bakery' },
    contact: { ...template.contact, enabled: false },
    newsletter: { ...template.newsletter, enabled: false },
}
