# The live demo

https://demo.voidsite.taraxvoid.dev is this repository with a made-up business on top, deployed from `main` by the `demo` job in `ci.yml`. Copies of the template never deploy it.

| File | What it does |
| --- | --- |
| `site.config.ts` | The business, on the template's own defaults: admin closed, kept out of search, labelled as a demo on every page |
| `seed.ts` | The content, on the template's own collections |
| `astro.config.mjs`, `overlay.ts` | The template's build, with `site.config.ts` swapped |
| `worker.ts`, `content.ts` | The template's Worker, plus loading the content |
| `wrangler.jsonc` | Its own Worker, D1, R2 and KV |

`aube run build:demo` builds it into `dist/`, and `aube run test:e2e:demo` tests it.

## How the content gets there

The Worker loads `seed.ts` through its own database binding, on the first page view after a deploy that changed it. CI can't do it: Cloudflare grants D1 access per account, not per database, so a token that can fill the demo can also overwrite every other database there.

It adds and updates. To remove an entry, delete it from `seed.ts` and from the database (`aube exec wrangler d1 execute voidsite-demo --remote --config demo/wrangler.jsonc`), or start over with a new database.

`/_emdash` answers 404 on the demo, and Emdash serves uploaded media from there. Images for the demo have to be files under `public/` until that changes.

## Setting it up (once)

In the Cloudflare account that has the `taraxvoid.dev` zone, on Workers Paid:

```sh
aube exec wrangler login
aube exec wrangler d1 create voidsite-demo
aube exec wrangler kv namespace create voidsite-demo-session
aube exec wrangler r2 bucket create voidsite-demo-media
```

Put the two ids in `demo/wrangler.jsonc`, over the `REPLACE-WITH` values. Then deploy once by hand, because a deploy token can only be made for a Worker that exists:

```sh
aube run build:demo
aube exec wrangler deploy
aube exec emdash secrets generate
aube exec wrangler secret put EMDASH_ENCRYPTION_KEY --config demo/wrangler.jsonc
```

Add this to `voidflow.config.ts`:

```ts
cloudflare: {
    account: '<Cloudflare account id>',
    envs: [{ env: 'demo', wrangler: 'demo/wrangler.jsonc' }],
},
rulesets: { environments: { demo: ['main'] } },
```

With an admin token in `CF_TOKEN_ADMIN`:

```sh
aube exec voidflow apply rulesets
aube exec voidflow plan tokens --local-wrangler demo    # must show the Worker voidsite-demo
aube exec voidflow apply tokens --local-wrangler demo   # sets the token and CLOUDFLARE_ACCOUNT_ID
```

The `demo` job is skipped until `CLOUDFLARE_ACCOUNT_ID` exists. After that every push to `main` deploys.
