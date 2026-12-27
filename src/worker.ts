import handler, {
    createScheduledHandler,
    PluginBridge,
} from '@emdash-cms/cloudflare/worker'
import { isAdminPath } from './lib/context'
import { siteConfig } from './site.config'

export { PluginBridge }

export default {
    ...handler,
    // Here and not in src/middleware.ts: Emdash's own middleware runs before
    // that one, and would redirect to its setup wizard.
    async fetch(request, env, ctx) {
        if (!siteConfig.admin && isAdminPath(new URL(request.url).pathname)) {
            return new Response('Not found', { status: 404 })
        }
        return handler.fetch(request, env, ctx)
    },
    scheduled: createScheduledHandler(),
} satisfies ExportedHandler<Env>
