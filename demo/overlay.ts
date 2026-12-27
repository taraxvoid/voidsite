import { fileURLToPath } from 'node:url'
import type { ViteUserConfig } from 'astro'

// Vite's own type, through Astro: vite is not a direct dependency.
type Plugin = Extract<
    NonNullable<ViteUserConfig['plugins']>[number],
    { name: string }
>

const path = (relative: string) =>
    fileURLToPath(new URL(relative, import.meta.url))
const TEMPLATE_CONFIG = path('../src/site.config.ts')
const DEMO_CONFIG = path('./site.config.ts')

/**
 * Swaps src/site.config.ts for demo/site.config.ts in a demo build. The demo
 * config itself still gets the template's, which it extends.
 */
export function siteConfigOverlay(): Plugin {
    return {
        name: 'voidsite-demo-site-config',
        enforce: 'pre',
        async resolveId(source, importer, options) {
            if (!/(^|\/)site\.config(\.ts)?$/.test(source)) return null
            if (importer?.split('?')[0] === DEMO_CONFIG) return null
            const resolved = await this.resolve(source, importer, {
                ...options,
                skipSelf: true,
            })
            return resolved?.id === TEMPLATE_CONFIG ? DEMO_CONFIG : resolved
        },
    }
}
