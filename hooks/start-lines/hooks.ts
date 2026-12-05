import type { EngineInterface } from 'claude-code'

import type { Entry } from '../config/config'
import { currentConfig } from '../config/current'
import { attribute, type Costs, entryCost, startLines } from './costs'
import { costKey } from './tokens'

const START_LINES_DELAY_MS = 2000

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
  const costs = breakdown ? attribute(breakdown, loadedPlugins) : { plugins: new Map<string, number>(), servers: new Map<string, number>() }
  for (const entry of entries) {
    const isLoaded = entry.kind === 'plugin' ? loadedPlugins.includes(entry.label) : connected.includes(entry.id)
    if (!isLoaded || !breakdown) continue
    await $.store.set(costKey(entry.id), entryCost(entry, costs) ?? 0)
  }
  return { costs, loadedPlugins }
}

/** The stored always-on cost of an entry, from the last time its item was loaded. */
export async function storedCost($: EngineInterface, id: string): Promise<number | undefined> {
  const value = await $.store.get(costKey(id))
  return typeof value === 'number' ? value : undefined
}

async function showStartLines($: EngineInterface): Promise<void> {
  const { entries, startLine } = await currentConfig($)
  const { costs, loadedPlugins } = await measure($, entries)
  if (!startLine) return
  const parkedIds = new Set(entries.filter(entry => entry.kind === 'plugin' && !loadedPlugins.includes(entry.label)).map(entry => entry.id))
  const { value: servers } = await $.state.get({ plugin: 'engine', key: 'servers' })
  const connected = (servers ?? []).filter(server => server.state === 'connected').map(server => server.name)
  for (const entry of entries) if (entry.kind === 'server' && !connected.includes(entry.id)) parkedIds.add(entry.id)
  const parked: { label: string; tokens: number | undefined }[] = []
  for (const entry of entries) if (parkedIds.has(entry.id)) parked.push({ label: entry.label, tokens: await storedCost($, entry.id) })
  const loaded = loadedPlugins.map(name => ({ name, tokens: costs.plugins.get(name) ?? 0 }))
  for (const line of startLines(loaded, parked)) $.ui.log(line)
}

/** Shows the two lines about two seconds after start, once plugins and servers have settled. */
export function scheduleStartLines($: EngineInterface): void {
  $.clock.after(START_LINES_DELAY_MS, () =>
    showStartLines($).catch(error => $.ui.log(`plugin-toggle: start lines failed: ${String(error)}`, { to: 'debug' })),
  )
}
