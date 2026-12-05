import type { EngineInterface, On } from 'claude-code'

import { currentConfig } from '../config/current'
import { hintKey } from '../parking/hooks'
import { itemState } from '../parking/parking'
import { readSeen, readSwitchedOn } from '../parking/state'
import { type ParkedItem, reminderFor, wasCompacted } from './reminder'

async function parkedItems($: EngineInterface): Promise<ParkedItem[]> {
  const { entries } = await currentConfig($)
  const switchedOn = await readSwitchedOn($)
  const seen = await readSeen($)
  const items: ParkedItem[] = []
  for (const entry of entries) {
    if (itemState(entry, switchedOn, seen) !== 'parked') continue
    const stored = entry.hint === undefined ? await $.store.get(hintKey(entry.id)) : undefined
    items.push({ label: entry.label, command: entry.command, hint: entry.hint ?? (typeof stored === 'string' ? stored : entry.label) })
  }
  return items
}

/** The last note sent, or undefined when none counts: never sent, or the context was compacted since. */
async function lastNote($: EngineInterface): Promise<string | undefined> {
  const [{ value: told }, { value: lastTokens }, usage] = await Promise.all([
    $.state.get({ plugin: 'plugin-toggle', key: 'told' }),
    $.state.get({ plugin: 'plugin-toggle', key: 'contextTokens' }),
    $.session.usage(),
  ])
  const tokens = usage.context.tokens
  if (tokens !== undefined) {
    await $.state.set({ plugin: 'plugin-toggle', key: 'contextTokens' }, tokens)
    if (wasCompacted(typeof lastTokens === 'number' ? lastTokens : undefined, tokens)) return undefined
  }
  return typeof told === 'string' && told !== '' ? told : undefined
}

/** Adds the parked list to the person's prompt at the first prompt, after each change, and after a compaction. */
export function installReminder(hook: On): void {
  hook('prompt.submit', async ($, e, next) => {
    const note = reminderFor({ isCommand: e.command !== undefined, originKind: e.origin?.kind }, await parkedItems($), await lastNote($))
    if (note === undefined) return next(e)
    await $.state.set({ plugin: 'plugin-toggle', key: 'told' }, note, { lasts: 'transcript' })
    return next({ ...e, context: [...(e.context ?? []), note] })
  }).catch(($, e, next) => next(e))
}
