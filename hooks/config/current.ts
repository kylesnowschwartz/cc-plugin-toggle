import type { EngineInterface } from 'claude-code'

import type { Config } from './config'
import { loadConfig } from './load'

let current: Promise<Config> | undefined

/** The configuration, read once per load of the mod. */
export async function currentConfig($: EngineInterface): Promise<Config> {
  current ??= loadConfig($)
  return current
}
