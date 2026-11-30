import type { APIRoute } from 'astro'
import { contextOrigin } from '../lib/context'
import { buildRobots } from '../lib/robots'
import { siteConfig } from '../site.config'

// Overrides the bare-bones robots.txt that emdash serves. Per context: its
// own Sitemap line when indexable. A non-indexable context stays crawlable
// so crawlers can fetch its pages and see their noindex (src/lib/robots.ts).
export const GET: APIRoute = ({ url, locals }) =>
    new Response(
        buildRobots({
            origin: contextOrigin(url, locals.context, locals.production),
            aiTraining: siteConfig.crawlers.aiTraining,
            indexable: locals.context.indexable,
        }),
        { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
    )
