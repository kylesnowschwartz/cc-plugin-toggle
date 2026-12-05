import type { EngineInterface } from 'claude-code'

import { currentConfig } from '../config/current'
import { pluginsToRestore, serversToRestore } from './parking'
import { readSwitchedOn } from './state'

const RESTORE_DELAY_MS = 1500

/** Brings back what the conversation had switched on: one plugin reload if needed, and a connect per server. */
async function restore($: EngineInterface): Promise<void> {
  const { entries } = await currentConfig($)
  const switchedOn = await readSwitchedOn($)
  if (switchedOn.length === 0) return
  const { value: plugins } = await $.state.get({ plugin: 'engine', key: 'plugins' })
  const loaded = (plugins ?? []).filter(plugin => plugin.state === 'enabled').map(plugin => plugin.name)
  const missing = pluginsToRestore(entries, switchedOn, loaded)
  if (missing.length > 0) {
    const reloaded = await $.command.run({ command: 'reload-plugins' }).then(
      result => result.text ?? '',
      (error: unknown) => `the plugin reload failed: ${String(error)}`,
    )
    $.ui.log(`plugin-toggle: switched back on ${missing.map(entry => entry.label).join(', ')}. ${reloaded}`.trim())
  }
  for (const entry of serversToRestore(entries, switchedOn)) {
    const result = await $.mcp.connect(entry.id).catch(() => undefined)
    if (result !== undefined && !result.isConnected) $.ui.log(`plugin-toggle: ${entry.label} did not connect: ${result.message}`)
  }
}

/** Runs the restore shortly after a start or a resume, once the engine has loaded plugins. */
export function scheduleRestore($: EngineInterface): void {
  $.clock.after(RESTORE_DELAY_MS, () => restore($).catch(error => $.ui.log(`plugin-toggle: restore failed: ${String(error)}`, { to: 'debug' })))
}
