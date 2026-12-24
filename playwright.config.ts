import { definePreviewConfig } from '@taraxvoid/voidflow/playwright'

export default definePreviewConfig({
    runner: 'aube',
    timeout: 60_000,
    // In CI the helper only looks at `ciPort`, but the editor suite builds the
    // Worker for a port of its own (scripts/test-editor-e2e.sh).
    ciPort: Number(process.env.PLAYWRIGHT_TEST_PORT ?? 4242),
})
