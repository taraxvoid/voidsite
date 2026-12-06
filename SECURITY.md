# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's "Report a
vulnerability" button on the repository's Security tab.

Do not open a public issue for a security problem. Include what you found,
how to reproduce it, and which version or commit it affects. You will get a
first reply within a few days.

## Scope

In scope: this repository's code, its CI workflows, and the default
configuration it ships (consent handling, the contact and newsletter
endpoints, Turnstile checks, robots and legal pages).

Out of scope: vulnerabilities in Astro, Emdash, Cloudflare or other upstream
projects (report those upstream), and sites deployed from this template that
changed its defaults.

## Secrets

Never commit `.env`, `.dev.vars` or `EMDASH_ENCRYPTION_KEY`. If you find a
secret in this repository or its history, report it as above.
