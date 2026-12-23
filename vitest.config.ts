import codspeedPlugin from '@codspeed/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
    // Measures `aube run bench` under the CodSpeed runner; a no-op elsewhere.
    plugins: [codspeedPlugin()],
    test: {
        passWithNoTests: true,
        include: ['test/{unit,pages}/**/*.test.ts'],
        isolate: false,
        benchmark: {
            include: ['test/bench/**/*.bench.ts'],
        },
    },
})
