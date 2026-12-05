import type { EngineInterface, On } from 'claude-code'

import { currentConfig } from '../config/current'
import { decidePlugin, decideServer, entryForPlugin, MOD, refuseReason } from './parking'
import { readSwitchedOn } from './state'

export const hintKey = (id: string): string => `hint:${id}`

/** Keeps a listed plugin's own description, the default hint for the agent. */
async function rememberDescription($: EngineInterface, id: string, root: string): Promise<void> {
  const text = await $.fs.read(`${root}/.claude-plugin/plugin.json`).catch(() => undefined)
  if (text === undefined) return
  const description = (JSON.parse(text) as { description?: unknown }).description
  if (typeof description === 'string' && description.trim() !== '') await $.store.set(hintKey(id), description.trim())
}

/** Refuses parked plugins at load and holds parked servers at connect; on any failure the item loads. */
export function installParking(hook: On): void {
  hook('plugin.register', async ($, e, next) => {
    if (e.requiredByOrganization) return next(e)
    const { entries } = await currentConfig($)
    const entry = entryForPlugin(entries, e)
    if (entry === undefined) return next(e)
    await rememberDescription($, entry.id, e.root).catch(() => undefined)
    const decision = decidePlugin(entries, await readSwitchedOn($), e)
    return decision.park ? { refuse: refuseReason(decision.entry) } : next(e)
  }).catch(($, e, next) => next(e))

  hook('mcp.connect', async ($, e, next) => {
    if (next.origin?.plugin === MOD) return next(e)
    const { entries } = await currentConfig($)
    const decision = decideServer(entries, await readSwitchedOn($), e.server)
    if (!decision.park) return next(e)
    return { value: { isConnected: false, reason: 'disabled', message: refuseReason(decision.entry) } }
  }).catch(($, e, next) => next(e))
}
