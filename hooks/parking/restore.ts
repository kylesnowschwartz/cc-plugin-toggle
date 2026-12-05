import type { EngineInterface } from 'claude-code'

import { reloadOutcome } from '../commands/commands'
import { currentConfig } from '../config/current'
import { reconcile, unparkable, unparkableLine } from './parking'
import { readSeen, readSwitchedOn } from './state'

export const RESTORE_DELAY_MS = 1500

/**
 * Makes the session match the conversation's switched-on list: one plugin
 * reload when a plugin is missing or loaded while parked, and a connect for each
 * switched-on server.
 */
export async function restore($: EngineInterface): Promise<void> {
  const { entries } = await currentConfig($)
  if (entries.length === 0) return
  const switchedOn = await readSwitchedOn($)
  const plan = reconcile(entries, switchedOn, await readSeen($))
  if (plan.toLoad.length > 0 || plan.toPark.length > 0) {
    const outcome = await $.command.run({ command: 'reload-plugins' }).then(reloadOutcome, (error: unknown) => ({
      ok: false as const,
      reason: error instanceof Error ? error.message : String(error),
    }))
    const stuck = outcome.ok ? unparkable(entries, switchedOn, await readSeen($)) : []
    const changed = [
      ...plan.toLoad.map(entry => `${entry.label} switched back on`),
      ...plan.toPark.filter(entry => !stuck.includes(entry)).map(entry => `${entry.label} parked`),
    ].join(', ')
    if (!outcome.ok) $.ui.log(`The plugin reload failed (${changed} did not happen): ${outcome.reason}`)
    else if (changed !== '') $.ui.log(`${changed}. ${outcome.text}`.trim())
    for (const entry of stuck) $.ui.log(unparkableLine(entry))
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
