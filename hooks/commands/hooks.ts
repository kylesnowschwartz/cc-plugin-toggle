import type { EngineInterface, On } from 'claude-code'

import type { Entry } from '../config/config'
import { currentConfig } from '../config/current'
import { unparkableLine } from '../parking/parking'
import { readSeen, readSwitchedOn, writeSwitchedOn } from '../parking/state'
import { measure, storedCost } from '../start-lines/hooks'
import type { ItemCost } from '../start-lines/tokens'
import { connectedText, listing, reloadFailedLine, reloadLine, reloadOutcome, toggle } from './commands'

/** Runs `/reload-plugins`, then reports it; when the reload fails the switched-on list goes back as it was. */
async function reloadAndReport($: EngineInterface, entry: Entry, isOn: boolean, before: string[]): Promise<void> {
  const outcome = await $.command.run({ command: 'reload-plugins' }).then(reloadOutcome, (error: unknown) => ({
    ok: false as const,
    reason: error instanceof Error ? error.message : String(error),
  }))
  if (!outcome.ok) {
    await writeSwitchedOn($, before)
    $.ui.log(reloadFailedLine(entry, isOn, outcome.reason))
    return
  }
  if (isOn) await measure($, (await currentConfig($)).entries).catch(() => undefined)
  else if ((await readSeen($)).loadedPlugins.includes(entry.label)) {
    $.ui.log(unparkableLine(entry))
    return
  }
  $.ui.log(reloadLine(entry, isOn, outcome.text, (await storedCost($, entry.id))?.alwaysOn))
}

/** Reloads from a timer, since a command hook cannot run a command itself. */
function reloadFor($: EngineInterface, entry: Entry, isOn: boolean, before: string[]): void {
  $.clock.after(0, () => reloadAndReport($, entry, isOn, before))
}

/** Registers `/toggle` and one `/toggle-<name>` command per entry; a refused one logs a line and the rest go on. */
export async function registerToggleCommands($: EngineInterface, entries: readonly Entry[]): Promise<void> {
  const specs = [
    { name: 'toggle', description: 'List parked plugins and servers, whether each is on, and its context cost', what: '/toggle' },
    ...entries.map(entry => ({
      name: entry.command,
      description: `Switch ${entry.kind === 'plugin' ? 'the plugin' : 'the MCP server'} ${entry.label} on or park it again`,
      what: `/${entry.command} for ${entry.label}`,
    })),
  ]
  for (const spec of specs)
    await $.command
      .register({ name: spec.name, description: spec.description })
      .catch((error: unknown) => $.ui.log(`${spec.what} was not registered: ${error instanceof Error ? error.message : String(error)}`))
}

/** Answers `/toggle` and each `/toggle-<name>`. */
export function installCommands(hook: On): void {
  hook('command.run', async ($, e, next) => {
    const { entries } = await currentConfig($)
    if (e.command === 'toggle') {
      const costs = new Map<string, ItemCost>()
      for (const entry of entries) {
        const cost = await storedCost($, entry.id)
        if (cost !== undefined) costs.set(entry.id, cost)
      }
      return { text: listing(entries, await readSwitchedOn($), await readSeen($), costs) }
    }
    const entry = entries.find(item => item.command === e.command)
    if (entry === undefined) return next(e)
    const before = await readSwitchedOn($)
    const change = toggle(entry, before)
    if (change.effect === 'connect') {
      const result = await $.mcp.connect(entry.id)
      if (!result.isConnected) return { text: connectedText(entry, result) }
      await writeSwitchedOn($, change.switchedOn)
      await measure($, entries).catch(() => undefined)
      return { text: connectedText(entry, result) }
    }
    await writeSwitchedOn($, change.switchedOn)
    if (change.effect === 'reload') reloadFor($, entry, change.switchedOn.includes(entry.id), before)
    return { text: change.text }
  }).catch(($, e, next) =>
    next.called || !e.command.startsWith('toggle') ? next(e) : { text: `The toggle command failed: ${next.error.message ?? next.error.kind}` },
  )
}
