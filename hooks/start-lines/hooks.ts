import type { EngineInterface } from 'claude-code'

import type { Entry } from '../config/config'
import { entryState } from '../commands/commands'
import { currentConfig } from '../config/current'
import { restore, RESTORE_DELAY_MS } from '../parking/restore'
import { readLingering, readSwitchedOn } from '../parking/state'
import { attribute, type Costs, entryCost, startLines } from './costs'
import { costKey, type ItemCost, readItemCost } from './tokens'

export type Measured = { costs: Costs; loadedPlugins: string[] }

/** Reads the local context estimate, and stores the cost of each entry whose item is loaded now. */
export async function measure($: EngineInterface, entries: readonly Entry[]): Promise<Measured> {
  const [usage, plugins, servers] = await Promise.all([
    $.session.usage({ breakdown: 'summary' }),
    $.state.get({ plugin: 'engine', key: 'plugins' }),
    $.state.get({ plugin: 'engine', key: 'servers' }),
  ])
  const loadedPlugins = (plugins.value ?? []).filter(plugin => plugin.state === 'enabled').map(plugin => plugin.name)
  const connected = (servers.value ?? []).filter(server => server.state === 'connected').map(server => server.name)
  const breakdown = usage.context.breakdown
  const costs = breakdown ? attribute(breakdown, loadedPlugins) : { plugins: new Map(), servers: new Map(), onDemandPlugins: new Map(), onDemandServers: new Map() }
  for (const entry of entries) {
    const isLoaded = entry.kind === 'plugin' ? loadedPlugins.includes(entry.label) : connected.includes(entry.id)
    if (!isLoaded || !breakdown) continue
    await $.store.set(costKey(entry.id), entryCost(entry, costs))
  }
  return { costs, loadedPlugins }
}

/** The stored always-on cost of an entry, from the last time its item was loaded. */
export async function storedCost($: EngineInterface, id: string): Promise<ItemCost | undefined> {
  return readItemCost(await $.store.get(costKey(id)))
}

async function showStartLines($: EngineInterface): Promise<void> {
  const { entries, startLine } = await currentConfig($)
  const { costs, loadedPlugins } = await measure($, entries)
  if (!startLine) return
  const switchedOn = await readSwitchedOn($)
  const lingering = await readLingering($)
  const parked: { label: string; cost: ItemCost | undefined }[] = []
  for (const entry of entries)
    if (entryState(entry, switchedOn, lingering) === 'parked') parked.push({ label: entry.label, cost: await storedCost($, entry.id) })
  const loaded = loadedPlugins.map(name => ({ name, tokens: costs.plugins.get(name) ?? 0 }))
  for (const line of startLines(loaded, parked)) $.ui.log(line)
}

/** After start: restore the switched-on items first, then show the two lines, so they describe the settled session. */
export function scheduleRestoreAndStartLines($: EngineInterface): void {
  $.clock.after(RESTORE_DELAY_MS, async () => {
    await restore($).catch(error => $.ui.log(`restore failed: ${String(error)}`, { to: 'debug' }))
    await showStartLines($).catch(error => $.ui.log(`start lines failed: ${String(error)}`, { to: 'debug' }))
  })
}
