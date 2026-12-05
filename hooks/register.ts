import type { Register } from 'claude-code'

import { installCommands, registerToggleCommands } from './commands/hooks'
import { currentConfig } from './config/current'
import { installParking } from './parking/hooks'
import { scheduleRestore } from './parking/restore'
import { installReminder } from './reminder/hooks'
import { scheduleStartLines } from './start-lines/hooks'

export const register: Register = hook => {
  installParking(hook)
  installCommands(hook)
  installReminder(hook)

  hook('session.start', async ($, e, next) => {
    const config = await currentConfig($)
    for (const problem of config.problems) $.ui.log(`plugin-toggle: ${problem}`)
    await registerToggleCommands($, config.entries)
    scheduleRestore($)
    scheduleStartLines($)
    return next(e)
  }).catch(($, e, next) => next(e))

  hook('session.load', async ($, e, next) => {
    const result = await next(e)
    scheduleRestore($)
    return result
  }).catch(($, e, next) => next(e))
}
