import type { Entry } from '../config/config'
import { type ItemState, itemState, type Seen, switchOff, switchOn } from '../parking/parking'
import { costText, formatTokens, type ItemCost, parkedCostText } from '../start-lines/tokens'

/** What a toggle command does to the switched-on list, and the line it prints. */
export type Toggle = {
  switchedOn: string[]
  /** What the command must do in the session after the list is written. */
  effect: 'reload' | 'connect' | 'none'
  text: string
}

export const toggle = (entry: Entry, switchedOn: readonly string[]): Toggle => {
  const isOn = switchedOn.includes(entry.id)
  if (entry.kind === 'plugin')
    return isOn
      ? { switchedOn: switchOff(switchedOn, entry.id), effect: 'reload', text: `${entry.label} is parked again (plugins reload now).` }
      : { switchedOn: switchOn(switchedOn, entry.id), effect: 'reload', text: `${entry.label} is loading (plugins reload now).` }
  if (isOn)
    return {
      switchedOn: switchOff(switchedOn, entry.id),
      effect: 'none',
      text: `${entry.label} stays connected until this session ends; it is parked from the next session.`,
    }
  return { switchedOn: switchOn(switchedOn, entry.id), effect: 'connect', text: `${entry.label} is connecting.` }
}

export const connectedText = (entry: Entry, result: { isConnected: boolean; message?: string }): string =>
  result.isConnected ? `${entry.label} is connected.` : `${entry.label} did not connect, so it stays parked: ${result.message ?? 'no reason given'}`

const STATE_TEXT: Record<ItemState, string> = {
  on: 'on',
  parked: 'parked',
  pending: 'switched on, not loaded yet',
  lingering: 'on until this session ends',
  unparkable: 'loaded; it cannot be parked in this session',
}

/** The `/toggle` listing: one line per entry with its state and last known always-on cost. */
export const listing = (
  entries: readonly Entry[],
  switchedOn: readonly string[],
  seen: Seen,
  costs: ReadonlyMap<string, ItemCost>,
): string => {
  if (entries.length === 0) return 'Nothing is parked. List plugins and servers in ~/.config/cc-plugin-toggle/config.json.'
  return entries
    .map(entry => {
      const state = itemState(entry, switchedOn, seen)
      const cost = costs.get(entry.id)
      const text = state === 'parked' ? `parked (${parkedCostText(cost)})` : `${STATE_TEXT[state]}, ${costText(cost)}`
      return `/${entry.command}  ${entry.label}: ${text}`
    })
    .join('\n')
}

/** The dim line after a plugin reload: the engine's own summary and the tokens added or removed. */
export const reloadLine = (entry: Entry, isOn: boolean, reloadText: string, tokens: number | undefined): string => {
  const change = tokens === undefined || tokens === 0 ? '' : ` (${isOn ? '+' : '-'}${formatTokens(tokens)} tokens always on)`
  return `${entry.label} ${isOn ? 'loaded' : 'parked'}${change}. ${reloadText}`.trim()
}

/** What a plugin reload came to: its summary, or why it failed. */
export type ReloadOutcome = { ok: true; text: string } | { ok: false; reason: string }

export const reloadOutcome = (result: { text?: string; exitCode?: number }): ReloadOutcome =>
  result.exitCode !== undefined && result.exitCode !== 0
    ? { ok: false, reason: result.text?.trim() || `it ended with exit code ${result.exitCode}` }
    : { ok: true, text: reloadSentence(result.text ?? '') }

/** The engine's `Reloaded: …` sentence alone, without the lines that follow it. */
export const reloadSentence = (text: string): string => text.match(/Reloaded:[\w ·]*/)?.[0].trim() ?? ''

export const reloadFailedLine = (entry: Entry, isOn: boolean, reason: string): string =>
  `The plugin reload failed, so ${entry.label} stays ${isOn ? 'parked' : 'on'}: ${reason}`
