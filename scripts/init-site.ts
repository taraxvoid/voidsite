/**
 * Set up a fresh copy of the template for one domain.
 *
 * Usage: aube run init-site <domain> [--name ...] [--yes]
 *
 * Asks for what the flags don't give, fills the placeholders in
 * src/site.config.ts, wrangler.jsonc and package.json, and writes a local
 * encryption key to .env. It never touches a Cloudflare or GitHub account;
 * it prints those commands instead.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { parseArgs } from 'node:util'
import {
    checkAnswers,
    defaultsFor,
    initSite,
    nextSteps,
    parseDomain,
    SITE_FILES,
    type SiteAnswers,
    type SiteFiles,
} from '../src/lib/init-site.ts'

const HELP = `Usage: aube run init-site <domain> [options]

  --name           Public name of the site
  --description    One sentence about it
  --entity         Who runs it, as named in the legal pages
  --jurisdiction   Whose law governs the terms, e.g. "the State of Nebraska, USA"
  --contact-email  Default hello@<domain>
  --privacy-email  Default privacy@<domain>
  --mail-from      Sender of the site's mail, default site@<domain>
  --slug           Worker, D1 and R2 name, default from the domain
  --yes            Take the defaults without asking; fail if a value is missing
  --help`

const text = { type: 'string' } as const

async function main() {
    const { values: flags, positionals } = parseArgs({
        allowPositionals: true,
        options: {
            name: text,
            description: text,
            entity: text,
            jurisdiction: text,
            'contact-email': text,
            'privacy-email': text,
            'mail-from': text,
            slug: text,
            yes: { type: 'boolean' },
            help: { type: 'boolean', short: 'h' },
        },
    })
    if (flags.help) return console.log(HELP)
    if (positionals.length !== 1) throw new Error(`Give one domain.\n\n${HELP}`)

    const domain = parseDomain(positionals[0] as string)
    const files = Object.fromEntries(
        SITE_FILES.map((path) => [path, readFileSync(path, 'utf8')]),
    ) as SiteFiles

    const ask = !flags.yes && process.stdin.isTTY
    const prompt = ask
        ? createInterface({ input: process.stdin, output: process.stdout })
        : undefined
    const value = async (
        given: string | undefined,
        question: string,
        fallback = '',
    ) => {
        if (given !== undefined) return given.trim()
        if (!prompt) return fallback
        const hint = fallback ? ` (${fallback})` : ''
        return (
            (await prompt.question(`${question}${hint}: `)).trim() || fallback
        )
    }

    const defaults = defaultsFor(domain)
    const answers: SiteAnswers = {
        domain,
        name: await value(flags.name, 'Site name'),
        description: await value(flags.description, 'One sentence about it'),
        entity: await value(flags.entity, 'Who runs it (legal name)'),
        jurisdiction: await value(
            flags.jurisdiction,
            'Whose law governs the terms, e.g. the State of Nebraska, USA',
        ),
        contactEmail: await value(
            flags['contact-email'],
            'Contact email',
            defaults.contactEmail,
        ),
        privacyEmail: await value(
            flags['privacy-email'],
            'Privacy requests email',
            defaults.privacyEmail,
        ),
        mailFrom: await value(
            flags['mail-from'],
            'Send mail from',
            defaults.mailFrom,
        ),
        slug: await value(
            flags.slug,
            'Worker and database name',
            defaults.slug,
        ),
    }
    prompt?.close()

    const problems = checkAnswers(answers)
    if (problems.length > 0) throw new Error(problems.join('\n'))

    // Every file is computed before any is written, so a failure leaves the
    // copy untouched.
    const today = new Date().toISOString().slice(0, 10)
    const updated = initSite(files, answers, today)
    for (const path of SITE_FILES) writeFileSync(path, updated[path])
    console.log(`Updated ${SITE_FILES.join(', ')}.`)

    // Long answers can pass 80 columns; the lint step would reject them.
    run('biome', ['check', '--write', ...SITE_FILES], 'aube run format')
    if (existsSync('.env')) {
        console.log('Kept the .env that is already here.')
    } else {
        run(
            'emdash',
            ['secrets', 'generate', '--write', '.env'],
            'aube exec emdash secrets generate --write .env',
        )
    }
    console.log(`\n${nextSteps(answers)}`)
}

/** Runs a project tool; if it can't, says which command to run instead. */
function run(tool: string, args: string[], instead: string) {
    const { status } = spawnSync(`node_modules/.bin/${tool}`, args, {
        stdio: ['ignore', 'ignore', 'inherit'],
    })
    if (status !== 0)
        console.log(`Still to do (run aube install first): ${instead}`)
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exit(1)
})
