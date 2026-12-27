// The live demo's build: the template's own config with the demo's site
// config, Worker entry and Cloudflare resources. Run by `aube run build:demo`.
import cloudflare from '@astrojs/cloudflare'
import { defineConfig } from 'astro/config'
import template from '../astro.config.mjs'
import { siteConfigOverlay } from './overlay.ts'

export default defineConfig({
    ...template,
    adapter: cloudflare({ configPath: './demo/wrangler.jsonc' }),
    vite: {
        ...template.vite,
        plugins: [...(template.vite?.plugins ?? []), siteConfigOverlay()],
    },
})
