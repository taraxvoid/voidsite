# Contributing

Thanks for looking. Bug reports, fixes and small features are welcome.
For anything larger, open an issue first so we can agree on the shape.

## Setup

voidsite uses aube (not npm, yarn or pnpm) with Node pinned in
`package.json`. Install the tools with `mise install`, then:

```sh
aube install
aube run dev
```

## Before you open a PR

```sh
aube run test:push   # lint + check + unit + e2e
```

The same checks run in CI, and the git hooks run them locally. Please do
not bypass the hooks.

## Ground rules

- Pure logic in `src/lib/` gets a unit test first.
- Privacy copy must match behavior. If a change adds a cookie, storage key,
  third-party request or vendor, update `src/pages/privacy.astro` and
  `src/site.config.ts`, and extend `test/e2e/legal.spec.ts`.
- Consent goes through `src/lib/consent.ts`. Do not load scripts around it.
- Accessibility: new public pages go in `paths` in `test/e2e/fixtures.ts`
  so axe covers them. Do not add claims to the accessibility page that tests
  cannot check.
- Style is Biome (4 spaces, single quotes, no semicolons). Use conventional
  commit messages.
- Do not commit secrets or real client data.

By contributing you agree your work is released under the MIT license.
