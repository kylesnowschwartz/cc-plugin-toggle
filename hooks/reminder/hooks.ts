import type { EngineInterface, On } from 'claude-code'

import { currentConfig } from '../config/current'
import { hintKey } from '../parking/hooks'
import { entryState } from '../commands/commands'
import { readLingering, readSwitchedOn } from '../parking/state'
import { isRealCompaction, type ParkedItem, reminderFor } from './reminder'

async function parkedItems($: EngineInterface): Promise<ParkedItem[]> {
  const { entries } = await currentConfig($)
  const switchedOn = await readSwitchedOn($)
  const lingering = await readLingering($)
  const items: ParkedItem[] = []
  for (const entry of entries) {
    if (entryState(entry, switchedOn, lingering) !== 'parked') continue
    const stored = entry.hint === undefined ? await $.store.get(hintKey(entry.id)) : undefined
    items.push({ label: entry.label, command: entry.command, hint: entry.hint ?? (typeof stored === 'string' ? stored : entry.label) })
  }
  return items
}

/** Adds the parked list to the person's prompt at the first prompt and after each change. */
export function installReminder(hook: On): void {
  hook('prompt.submit', async ($, e, next) => {
    const { value: told } = await $.state.get({ plugin: 'plugin-toggle', key: 'told' })
    const note = reminderFor({ isCommand: e.command !== undefined, originKind: e.origin?.kind }, await parkedItems($), typeof told === 'string' && told !== '' ? told : undefined)
    if (note === undefined) return next(e)
    await $.state.set({ plugin: 'plugin-toggle', key: 'told' }, note, { lasts: 'transcript' })
    return next({ ...e, context: [...(e.context ?? []), note] })
  }).catch(($, e, next) => next(e))

  hook('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (isRealCompaction(e.trigger, result)) await $.state.set({ plugin: 'plugin-toggle', key: 'told' }, '', { lasts: 'transcript' })
    return result
  }).catch(($, e, next) => next(e))
}
