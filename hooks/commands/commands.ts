import type { Entry } from '../config/config'
import { switchOff, switchOn } from '../parking/parking'
import { formatTokens } from '../start-lines/tokens'

/** What a toggle command does to the lists, and the line it prints. */
export type Toggle = {
  switchedOn: string[]
  /** Servers parked by command that stay connected until the session ends. */
  lingering: string[]
  /** What the command must do in the session after the lists are written. */
  effect: 'reload' | 'connect' | 'none'
  text: string
}

export const toggle = (entry: Entry, switchedOn: readonly string[], lingering: readonly string[]): Toggle => {
  const isOn = switchedOn.includes(entry.id)
  if (entry.kind === 'plugin')
    return isOn
      ? { switchedOn: switchOff(switchedOn, entry.id), lingering: [...lingering], effect: 'reload', text: `${entry.label} is parked again (plugins reload now).` }
      : { switchedOn: switchOn(switchedOn, entry.id), lingering: [...lingering], effect: 'reload', text: `${entry.label} is loading (plugins reload now).` }
  if (isOn)
    return {
      switchedOn: switchOff(switchedOn, entry.id),
      lingering: switchOn(lingering, entry.id),
      effect: 'none',
      text: `${entry.label} stays connected until this session ends; it is parked from the next session.`,
    }
  return { switchedOn: switchOn(switchedOn, entry.id), lingering: switchOff(lingering, entry.id), effect: 'connect', text: `${entry.label} is connecting.` }
}

export const connectedText = (entry: Entry, result: { isConnected: boolean; message?: string }): string =>
  result.isConnected ? `${entry.label} is connected.` : `${entry.label} did not connect, so it stays parked: ${result.message ?? 'no reason given'}`

export type EntryState = 'on' | 'parked' | 'lingering'

export const entryState = (entry: Entry, switchedOn: readonly string[], lingering: readonly string[]): EntryState =>
  switchedOn.includes(entry.id) ? 'on' : lingering.includes(entry.id) ? 'lingering' : 'parked'

const STATE_TEXT: Record<EntryState, string> = { on: 'on', parked: 'parked', lingering: 'on until this session ends' }

/** The `/toggle` listing: one line per entry with its state and last known always-on cost. */
export const listing = (
  entries: readonly Entry[],
  switchedOn: readonly string[],
  lingering: readonly string[],
  costs: ReadonlyMap<string, number>,
): string => {
  if (entries.length === 0) return 'Nothing is parked. List plugins and servers in ~/.config/cc-plugin-toggle/config.json.'
  return entries
    .map(entry => {
      const cost = costs.get(entry.id)
      const figure = cost === undefined ? 'not measured yet' : `${formatTokens(cost)} tokens`
      return `/${entry.command}  ${entry.label}: ${STATE_TEXT[entryState(entry, switchedOn, lingering)]}, ${figure}`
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
    : { ok: true, text: result.text ?? '' }

export const reloadFailedLine = (entry: Entry, isOn: boolean, reason: string): string =>
  `The plugin reload failed, so ${entry.label} stays ${isOn ? 'parked' : 'on'}: ${reason}`
