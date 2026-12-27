// voidflow settings for this repo; `kind` picks the defaults: https://github.com/taraxvoid/voidflow/blob/main/docs/config.md
// No `cloudflare` section: this is the template repo, so nothing deploys from it.

import type { VoidflowConfig } from '@taraxvoid/voidflow/config'

export default {
    kind: 'site',
    // The baseline settings (PR and issue policy, Dependabot, secret scanning,
    // CodeQL) are always checked. `enable` adds opt-ins that must be on,
    // `disable` lists settings that must stay off.
    settings: {
        enable: ['pvr', 'aube-relock'],
        disable: ['update-branch'],
    },
} satisfies VoidflowConfig
