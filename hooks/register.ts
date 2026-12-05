import type { Register } from 'claude-code'

import { loadConfig } from './config/load'

export const register: Register = hook => {
  hook('session.start', async ($, e, next) => {
    const config = await loadConfig($)
    for (const problem of config.problems) $.ui.log(`plugin-toggle: ${problem}`)
    return next(e)
  })
}
