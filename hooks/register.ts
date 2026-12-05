import type { Register } from 'claude-code'

import { currentConfig } from './config/current'
import { installParking } from './parking/hooks'

export const register: Register = hook => {
  installParking(hook)

  hook('session.start', async ($, e, next) => {
    const config = await currentConfig($)
    for (const problem of config.problems) $.ui.log(`plugin-toggle: ${problem}`)
    return next(e)
  })
}
