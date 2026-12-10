// voidflow settings for this repo; `kind` picks the defaults: https://github.com/taraxvoid/voidflow/blob/main/docs/config.md
// No `cloudflare` section: this is the template repo, so nothing deploys from it.

import type { VoidflowConfig } from '@taraxvoid/voidflow/config'

export default { kind: 'site' } satisfies VoidflowConfig
