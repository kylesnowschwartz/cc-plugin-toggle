import type { EngineInterface, On } from 'claude-code'

import type { Entry } from '../config/config'
import { currentConfig } from '../config/current'
import { readLingering, readSwitchedOn, writeLingering, writeSwitchedOn } from '../parking/state'
import { costKey } from '../start-lines/tokens'
import { connectedText, listing, reloadLine, toggle } from './commands'

async function storedCost($: EngineInterface, id: string): Promise<number | undefined> {
  const value = await $.store.get(costKey(id))
  return typeof value === 'number' ? value : undefined
}

/** Runs `/reload-plugins` from a timer, since a command hook cannot run a command itself, then reports it. */
function reloadFor($: EngineInterface, entry: Entry, isOn: boolean): void {
  $.clock.after(0, async () => {
    const reloaded = await $.command.run({ command: 'reload-plugins' }).then(
      result => result.text ?? '',
      (error: unknown) => `The plugin reload failed: ${String(error)}`,
    )
    const tokens = await storedCost($, entry.id)
    $.ui.log(reloadLine(entry, isOn, reloaded, tokens))
  })
}

/** Registers `/toggle` and one `/toggle-<name>` command per entry. */
export async function registerToggleCommands($: EngineInterface, entries: readonly Entry[]): Promise<void> {
  await $.command.register({ name: 'toggle', description: 'List parked plugins and servers, whether each is on, and its context cost' })
  for (const entry of entries)
    await $.command.register({
      name: entry.command,
      description: `Switch ${entry.kind === 'plugin' ? 'the plugin' : 'the MCP server'} ${entry.label} on or park it again`,
    })
}

/** Answers `/toggle` and each `/toggle-<name>`. */
export function installCommands(hook: On): void {
  hook('command.run', async ($, e, next) => {
    const { entries } = await currentConfig($)
    if (e.command === 'toggle') {
      const costs = new Map<string, number>()
      for (const entry of entries) {
        const cost = await storedCost($, entry.id)
        if (cost !== undefined) costs.set(entry.id, cost)
      }
      return { text: listing(entries, await readSwitchedOn($), await readLingering($), costs) }
    }
    const entry = entries.find(item => item.command === e.command)
    if (entry === undefined) return next(e)
    const change = toggle(entry, await readSwitchedOn($), await readLingering($))
    await writeSwitchedOn($, change.switchedOn)
    await writeLingering($, change.lingering)
    if (change.effect === 'reload') reloadFor($, entry, change.switchedOn.includes(entry.id))
    if (change.effect === 'connect') return { text: connectedText(entry, await $.mcp.connect(entry.id)) }
    return { text: change.text }
  }).catch(($, e, next) =>
    next.called || !e.command.startsWith('toggle') ? next(e) : { text: `The toggle command failed: ${String(next.error)}` },
  )
}
