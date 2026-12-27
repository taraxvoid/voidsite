# voidsite

**A business site built to convert, live on Cloudflare in an afternoon.**

A free, open-source starter that gives a small business a working site with real content structure on day one, laid out so customers and the AI agents shopping for them can find you, trust you and act. Content gets edited in a web admin: no git, no plugins to patch, no server to babysit.

### Runs on Cloudflare

Workers, D1, R2 and KV. The same network behind DDoS protection for a big slice of the web serves your site from the edge. Nothing to patch, no box to keep up, and a small site usually fits the free tier.

### Nothing broken ships

- Every pull request gets lint, type, unit, end-to-end and accessibility (axe) tests, plus its own live preview on a **separate** Worker, with separate data and a separate deploy token, so neither a preview nor the job that builds it can touch production.
- Production deploys only from `main`, only after the same checks, and gets smoke-tested once live.
- Secret scanning, dependency audits, a one-day cooldown on brand-new package releases, and Renovate keep the supply chain boring.

### Agent-native

AI assistants answer "who does X near me" from what their crawlers can read. voidsite keeps that path open, and its tests check it the way the [rvnflt](https://ravenflight.io) agent-legibility audit does:

- Every AI search and assistant crawler (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, PerplexityBot and more) is allowed. Only crawlers that collect training data are refused, and that's one setting to flip.
- Pages are server-rendered, so agents read them without running JavaScript.
- Posts, pages and post lists answer `Accept: text/markdown` with markdown made from the stored content, on any Cloudflare plan. (Cloudflare's own Markdown for Agents converts the HTML of every page, and needs a Pro plan or higher.)
- Nothing carries `noindex` or `nosnippet`, so pages stay eligible for AI answers.

### Described to agents, reachable by people

- Every page carries JSON-LD for the business (`Organization`, `LocalBusiness` or a subtype, with its services, area and profiles), built from `business` in `src/site.config.ts`; empty fields are left out. Pages can add more, e.g. `faqSchema()`.
- An optional contact form (`contact.enabled`): Cloudflare Turnstile, one message per visitor per hour, delivery by Cloudflare Email Sending, and nothing sent from previews. Turning it on adds Turnstile to the privacy and sub-processor pages.
- An optional newsletter signup at `/subscribe` (`newsletter.enabled`), behind a provider adapter in `src/lib/newsletter/` with Buttondown as the first provider. The browser only talks to this site; the Worker passes the address to the provider (secret `NEWSLETTER_API_KEY`), which sends the confirmation email and owns the list. Same Turnstile, rate limit and preview rules as the contact form. Turning it on adds Turnstile and the provider to the privacy and sub-processor pages. Editors can also insert a "Newsletter signup" block into any Page or Post (offered only while `newsletter.enabled`; an in-repo Emdash plugin in `src/plugins/newsletter-signup/`), and templates can use `src/components/NewsletterCta.astro` directly.

### Measure what converts

Cookieless PostHog out of the box, and Google Analytics or Tag Manager behind a consent banner when you want them.

### And it's compliant

Privacy, terms and accessibility pages are generated from one config file, and tests check them against what the site actually does: no cookies or storage before consent, Global Privacy Control honored, CCPA do-not-sell and sub-processor pages when you need them. Light and dark themes, no flash, works without JavaScript.

### On the roadmap

- A home page built from the business's structured data (the JSON-LD itself ships: see below).
- Quote and signup forms on the contact form's Turnstile plumbing, feeding a lead ledger in D1 with CRM hand-off.
- Stripe Payment Links and hosted Checkout, with signed webhooks recording each payment against the page that sold it. Card details never touch the site.
- An integration registry: declare a vendor once, and the privacy page, sub-processor list and consent gating follow.
- One-click Deploy to Cloudflare.
- WordPress migration that keeps every URL working (a redirect for every change).

### Want it done for you?

[Ravenflight](https://ravenflight.io) runs voidsite as a managed service: WordPress migration, setup, monitoring and updates.

> The legal pages are a starting point, not legal advice. Review them with counsel before launch, and re-check them whenever the site starts collecting something new.

## Use this template

Click **Use this template** on GitHub. Then, in your copy:

1. **Set it up for your domain.** This asks for the site's name, legal entity, emails and jurisdiction, and fills them in (`--help` lists the flags for doing it without questions):
   ```fish
   aube install
   aube run init-site mysite.org
   ```
   It names the package, Worker, D1 and R2 after the domain, sets the public origin, writes a local encryption key to `.env`, and prints the Cloudflare and GitHub commands for steps 4 to 6. It never touches either account itself.
2. **Public origin.** `vars.EMDASH_SITE_URL` in `wrangler.jsonc` must stay the production URL. Emdash refuses production setup without it and derives the passkey's relying-party id from it, so with the wrong value passkeys fail with a "Security error". CI's deploy job refuses to run while `example.com` is still there. The shared preview database also needs its own one-time setup wizard run, on a Preview that has a real origin.
3. **Site details.** Look over `src/site.config.ts` and fill in the optional parts: business details, contact form, newsletter. That file drives the footer and every legal page.
4. **Cloudflare resources.** One-time, from the project directory (with your site's name in place of `voidsite`):
   ```fish
   aube exec wrangler login
   aube exec wrangler d1 create voidsite-preview        # copy its id into env.preview (d1_databases)
   aube exec wrangler r2 bucket create voidsite-media
   aube exec wrangler r2 bucket create voidsite-media-preview
   aube exec wrangler kv namespace create voidsite-preview-session      # copy its id into env.preview (SESSION)
   aube exec wrangler kv namespace create voidsite-preview-rate-limit   # copy its id into env.preview (RATE_LIMIT)
   ```
   Production D1 and KV is created on the first deploy (the starter's behaviour); the preview resources need their ids in `wrangler.jsonc`, each one twice: in `env.preview` and in its `previews` block, which inherits nothing.

   For mail (Emdash sign-in links and invites, the contact form), onboard the domain of `mailFrom` in `site.config.ts` with Cloudflare Email Sending in the dashboard. Until it is accepted, Cloudflare rejects every message; the `EMAIL` binding in `wrangler.jsonc` needs no other setup or API key.
5. **Encryption key.** Emdash needs `EMDASH_ENCRYPTION_KEY` (it encrypts plugin secrets and checks it at startup). Generate one per environment with Emdash's own tool; never reuse or commit it:
   ```fish
   aube exec emdash secrets generate --write .env      # local dev (.env is gitignored; init-site did this)
   aube exec emdash secrets generate                   # prints a key; then:
   aube exec wrangler secret put EMDASH_ENCRYPTION_KEY # production, paste the key
   ```
   Use a different key for the `PREVIEW_EMDASH_ENCRYPTION_KEY` secret (step 6).
6. **Deploy tokens.** CI uses two Cloudflare tokens, each scoped to one Worker and stored in its own GitHub environment: `prod` (only `main` can use it) and `preview` (any PR branch can). Don't create a repository secret `CLOUDFLARE_API_TOKEN`: every job could read it, PR jobs included. A token is scoped to a Worker that exists, so create both Workers with your own login first:
   ```fish
   aube run build && aube exec wrangler deploy
   CLOUDFLARE_ENV=preview aube run build && aube exec wrangler deploy --env preview
   ```
   The first production deploy creates the D1 database and the two KV namespaces and, run in a terminal, writes their ids into `wrangler.jsonc`. Check that the production `SESSION` and `RATE_LIMIT` entries (the top-level `kv_namespaces`) both have an `id` and that `DB` has a `database_id`, then commit them. Pinning the KV ids is recommended, not required: without them a deploy reuses the namespaces the Worker already has bound. If the Worker lacks a binding (it was renamed or recreated, say), CI has to create the namespace, and its token has no KV access, so the deploy fails with `Authentication error [code: 10000]`. If a KV id is missing, `aube exec wrangler kv namespace list` shows it: look for `<name>-session` and `<name>-rate-limit`.

   Add this to `voidflow.config.ts` and get it, with `wrangler.jsonc`, onto `main` (voidflow reads the Worker names there):
   ```ts
   cloudflare: {
       account: '<Cloudflare account id>',
       envs: [{ env: 'prod' }, { env: 'preview', zones: [] }],
   },
   rulesets: { environments: { prod: ['main'] } },
   ```
   Then, with an admin token in `CF_TOKEN_ADMIN` ([its permissions](https://github.com/taraxvoid/voidflow/blob/main/CONTRIBUTING.md#cloudflare-deploy-tokens-as-code); keep it on your machine):
   ```fish
   aube exec voidflow apply rulesets     # limits the prod environment to main
   aube exec voidflow plan tokens        # preview must show <name>-preview, not the production Worker
   aube exec voidflow apply tokens       # mints both tokens, sets the secrets and CLOUDFLARE_ACCOUNT_ID
   gh secret set PREVIEW_EMDASH_ENCRYPTION_KEY --env preview
   ```
   Deploy tokens can't look databases up by name either, so `apply tokens` writes the production database's `database_id` into `wrangler.jsonc` if it is still missing: commit that. It doesn't do this for the KV ids. Add required reviewers to `prod` if you want a gate.
7. **Analytics (optional).** Set repository *variables*: `PUBLIC_POSTHOG_PROJECT_TOKEN` (and `PUBLIC_POSTHOG_HOST`), and/or `PUBLIC_GA_MEASUREMENT_ID` (`G-…`) or `PUBLIC_GTM_ID` (`GTM-…`). If both a GA4 id and a GTM id are set, GTM wins, because GA4 normally lives inside the container. The banner, footer "Cookie settings" link, privacy wording and sub-processor list appear automatically when a Google tag is set. In Google Analytics keep Google signals and ad personalization off, and if you use GTM, make sure every tag respects Consent Mode.
8. **Dependency scanning.** Install the [Socket](https://socket.dev/blog/introducing-pnpm-support) GitHub App on the repository; it analyses `pnpm-lock.yaml`. (Socket documents no local scanner for pnpm lockfiles, unlike Bun's.) `pnpm-workspace.yaml` (read by aube) already holds new releases back for a day (`minimumReleaseAge`).
9. **First run.** `aube run dev`, open `/_emdash/admin`, and finish the setup wizard (this creates the first admin passkey and seeds demo content). Invite editors from the admin.
10. **Site title.** In the setup wizard, use the same site title as `name` in `site.config.ts`: the page `<title>`, JSON-LD and social tags come from Emdash's settings, while the legal copy uses `site.config.ts`.
11. **Cookies and storage.** `aube run test:e2e:editor` signs in with a virtual passkey and checks that an editor gets exactly `astro-session` and `__em_d1_bookmark` (session, HttpOnly) plus the `emdash-editor` and `emdash-toolbar-labels` storage keys, that the privacy page names them, and that visitors get nothing. Two entries on the privacy page can't be exercised that way and come from Emdash's source: `emdash_oauth_csrf` (only during external-provider sign-in) and `emdash-toolbar-dismissed` (only after dismissing the toolbar). Re-run this after upgrading Emdash.

## Everyday commands

```fish
aube run dev                # http://localhost:4321, admin at /_emdash/admin
aube run lint               # Biome
aube run check              # astro check (types)
aube run test:unit          # Vitest
aube run test:e2e           # builds with a fake GA id, then Playwright (mobile + desktop, axe)
aube run test:e2e:editor    # wizard + virtual passkey + signed-in cookie/storage check (wipes local D1)
aube run test:e2e:gtm       # builds with only a Tag Manager id, runs the consent specs for that path
aube run check:placeholders # fails while example.com / "your jurisdiction" / REPLACE-WITH remain (CI's deploy runs it)
aube run test:push          # what the pre-push hook runs
aube run check:licenses
```

The package manager is [aube](https://aube.sh/). `mise.toml` installs it (or `mise use -g aube`), `packageManager` in `package.json` pins the exact version, and Node is pinned by `devEngines.runtime`; aube resolves that Node (installing it through mise) and uses it for `aube run` scripts. Tools run outside aube (an editor's language server, a global `wrangler`) still use the Node on your `PATH`. aube reads and writes `pnpm-lock.yaml` and `pnpm-workspace.yaml` in place, and locally links `node_modules` into its global virtual store, so worktrees share package trees. `aube store prune` drops entries no project uses any more.

## How it deploys

- Until the repository variable `CLOUDFLARE_ACCOUNT_ID` is set, the deploy and preview jobs are skipped, so a fresh copy isn't red. Then:
- Push to `main`: validate, then check placeholders, deploy to production (the `prod` environment) and smoke-test the live site.
- Pull request: validate, then `wrangler preview` (open beta) publishes a Preview named `pr-<number>` under the separate Worker `<name>-preview` (`env.preview` in `wrangler.jsonc`) and comments its URL on the PR. Closing the PR deletes it. Two things are isolated: the data (its own D1, R2 and KV) and the credential (the `preview` environment's token can deploy `<name>-preview`, not production). If you protect previews with Cloudflare Access, the smoke tests need to send Access headers.

Previews don't auto-provision D1 or KV, so create them once as in setup step 4.

### Upgrading a site that has a repository-wide token

Sites set up before `env.preview` existed keep previews under the production Worker, with a repository secret `CLOUDFLARE_API_TOKEN` that every PR job can read. Merging the template change doesn't fix that by itself:

1. Merge the new `wrangler.jsonc` and `ci.yml`, moving your preview ids from the top-level `previews` into `env.preview` and its `previews`.
2. Recommended: pin the production ids in the top-level `kv_namespaces`. Add `SESSION` if it isn't listed, and give `SESSION` and `RATE_LIMIT` the `id` of the namespace the production Worker already uses (its Bindings tab in the dashboard shows them). A deploy to an existing Worker doesn't write these ids for you. It works without them while the Worker keeps its bindings (see setup step 6). `DB` does need its `database_id`, which `apply tokens` writes in the next step.
3. Create the preview Worker, add the `voidflow.config.ts` sections and run the commands in setup step 6. Until then the preview job fails.
4. Move `PREVIEW_EMDASH_ENCRYPTION_KEY` to the `preview` environment (use the same key, or the preview database's encrypted settings can't be read) and delete the repository one.
5. Delete the repository-wide token secret with `aube exec voidflow apply tokens --prune`. This step matters most: a job falls back to it when its environment has no token.
6. Revoke the old token in the Cloudflare dashboard, and delete the old Previews under the production Worker.

## Editing content

Editors use `/_emdash/admin`. Content models live in `seed/seed.json`; `AGENTS.md` and `.agents/skills/` (from Emdash) describe them for coding agents. The public sitemap at `/sitemap.xml` and its collection sitemaps come from Emdash (through `src/pages/sitemap*.ts`). On a multi-context site `/sitemap.xml` is per context; the collection sitemaps belong to the canonical context only, until content gets contexts of its own.

### Editing with an AI client

Emdash serves an MCP server at `/_emdash/api/mcp`, so an editor can connect Claude, ChatGPT or another client to the site and have it draft, update and publish content. The template leaves it on (`mcp: true` in `astro.config.mjs`).

- It takes a bearer token on every request: one granted through Emdash's OAuth consent page, or a personal access token an admin creates. No token, or only an admin's browser session, gets a 401.
- A token is limited by its scopes and by its owner's role. Emdash's consent page has every requested permission ticked, so untick what the client doesn't need. An admin's token can change the schema, settings and content.
- Public without a token: the discovery documents (`/.well-known/oauth-protected-resource` and `/.well-known/oauth-authorization-server/_emdash`) and client registration (`/_emdash/api/oauth/register`, rate limited), as OAuth needs. Registering grants nothing until someone signed in approves it.
- Treat what the client reads as untrusted: text in a post, a comment or an upload can carry instructions for it. Have it write drafts, and review them before publishing.

If nobody will use it, set `mcp: false`, which removes the endpoint.

## Caveats

- **Requires a PAID Cloudflare Workers plan.** The bundled Worker is about 16 MiB (4.1 MiB gzipped) with Emdash, over the free plan's 3 MiB gzip limit, so production needs Workers Paid. That is Emdash's own footprint, not something voidsite adds.
- License exception - introduces GPL kudzu =  `@wordpress/block-serialization-default-parser` (GPL-2.0-or-later) comes in through Emdash's WordPress import and is allow-listed at an exact version in `scripts/check-licenses.ts`, with the reasoning. Revisit it if you ship the bundle to others.
