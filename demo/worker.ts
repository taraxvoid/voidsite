import worker, { PluginBridge } from '../src/worker'
import { loadDemoContent } from './content'

export { PluginBridge }

// Per isolate, and only a flag: Workers can't share a pending promise between
// requests. Two requests may both load the content after a deploy; the loser
// logs an error and the content is there either way.
let checked = false

/** The template's Worker, plus loading the demo content after a deploy. */
export default {
    ...worker,
    async fetch(request, env, ctx) {
        // First, so Emdash has created its tables.
        const response = await worker.fetch(request, env, ctx)
        if (checked || request.method !== 'GET' || response.status >= 400)
            return response
        try {
            const wrote = await loadDemoContent()
            checked = true
            // The first answer predates the content.
            return wrote ? worker.fetch(request, env, ctx) : response
        } catch (error) {
            console.error('Loading the demo content failed:', error)
            return response
        }
    },
} satisfies ExportedHandler<Env>
