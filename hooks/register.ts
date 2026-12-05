import type { Register } from 'claude-code'

import { installCommands, registerToggleCommands } from './commands/hooks'
import { currentConfig } from './config/current'
import { installParking } from './parking/hooks'

export const register: Register = hook => {
  installParking(hook)
  installCommands(hook)

  hook('session.start', async ($, e, next) => {
    const config = await currentConfig($)
    for (const problem of config.problems) $.ui.log(`plugin-toggle: ${problem}`)
    await registerToggleCommands($, config.entries)
    return next(e)
  })
}
