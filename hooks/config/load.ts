import type { EngineInterface } from 'claude-code'

import { type Config, configPath, EMPTY_CONFIG, parseConfig } from './config'

/** Reads the person's configuration file; a file that cannot be read parks nothing. */
export async function loadConfig($: EngineInterface): Promise<Config> {
  const path = configPath(await $.env.get('HOME'), await $.env.get('XDG_CONFIG_HOME'))
  if (path === undefined) return EMPTY_CONFIG
  const text = await $.fs.read(path).catch(() => undefined)
  return parseConfig(text)
}
