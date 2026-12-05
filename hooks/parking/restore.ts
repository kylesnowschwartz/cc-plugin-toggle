import type { EngineInterface } from 'claude-code'

import { reloadOutcome } from '../commands/commands'
import { currentConfig } from '../config/current'
import { reconcile } from './parking'
import { readLingering, readSwitchedOn, writeLingering } from './state'

export const RESTORE_DELAY_MS = 1500

/**
 * Makes the session match the conversation's switched-on list: one plugin
 * reload when a plugin is missing or loaded while parked, a connect for each
 * switched-on server, and connected servers that are not on kept as lingering.
 */
export async function restore($: EngineInterface): Promise<void> {
  const { entries } = await currentConfig($)
  if (entries.length === 0) return
  const switchedOn = await readSwitchedOn($)
  const [plugins, servers] = await Promise.all([
    $.state.get({ plugin: 'engine', key: 'plugins' }),
    $.state.get({ plugin: 'engine', key: 'servers' }),
  ])
  const loaded = (plugins.value ?? []).filter(plugin => plugin.state === 'enabled').map(plugin => plugin.name)
  const connected = (servers.value ?? []).filter(server => server.state === 'connected').map(server => server.name)
  const plan = reconcile(entries, switchedOn, await readLingering($), loaded, connected)
  await writeLingering($, plan.lingering)
  if (plan.toLoad.length > 0 || plan.toPark.length > 0) {
    const outcome = await $.command.run({ command: 'reload-plugins' }).then(reloadOutcome, (error: unknown) => ({
      ok: false as const,
      reason: error instanceof Error ? error.message : String(error),
    }))
    const changed = [
      ...plan.toLoad.map(entry => `${entry.label} switched back on`),
      ...plan.toPark.map(entry => `${entry.label} parked`),
    ].join(', ')
    $.ui.log(outcome.ok ? `${changed}. ${outcome.text}`.trim() : `The plugin reload failed (${changed} did not happen): ${outcome.reason}`)
  }
  for (const entry of plan.toConnect) {
    const result = await $.mcp.connect(entry.id).catch(() => undefined)
    if (result !== undefined && !result.isConnected) $.ui.log(`${entry.label} did not connect: ${result.message}`)
  }
}

/** Runs the restore shortly after a resume, once the engine has loaded plugins. */
export function scheduleRestore($: EngineInterface): void {
  $.clock.after(RESTORE_DELAY_MS, () => restore($).catch(error => $.ui.log(`restore failed: ${String(error)}`, { to: 'debug' })))
}
