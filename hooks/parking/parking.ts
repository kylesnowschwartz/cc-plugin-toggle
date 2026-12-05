import type { Entry } from '../config/config'

export const MOD = 'plugin-toggle'

/** A plugin as `plugin.register` names it. */
export type PluginSeen = { name: string; provenance: string }

/** Whether an entry names this plugin: by `<name>@<marketplace>`, or by bare name. */
export const entryNamesPlugin = (entry: Entry, plugin: PluginSeen): boolean =>
  entry.kind === 'plugin' && (entry.id === plugin.provenance || entry.id === plugin.name)

export const entryForPlugin = (entries: readonly Entry[], plugin: PluginSeen): Entry | undefined =>
  entries.find(entry => entryNamesPlugin(entry, plugin))

export const entryForServer = (entries: readonly Entry[], server: string): Entry | undefined =>
  entries.find(entry => entry.kind === 'server' && entry.id === server)

export type Decision = { park: false } | { park: true; entry: Entry }

const decide = (entry: Entry | undefined, switchedOn: readonly string[]): Decision =>
  entry === undefined || switchedOn.includes(entry.id) ? { park: false } : { park: true, entry }

/** A listed plugin that is not switched on is refused; any other loads. */
export const decidePlugin = (entries: readonly Entry[], switchedOn: readonly string[], plugin: PluginSeen): Decision =>
  decide(entryForPlugin(entries, plugin), switchedOn)

/** A listed server that is not switched on is held; any other connects. */
export const decideServer = (entries: readonly Entry[], switchedOn: readonly string[], server: string): Decision =>
  decide(entryForServer(entries, server), switchedOn)

export const refuseReason = (entry: Entry): string => `parked by ${MOD}; /${entry.command} switches it on`

export const switchOn = (list: readonly string[], id: string): string[] => (list.includes(id) ? [...list] : [...list, id])

export const switchOff = (list: readonly string[], id: string): string[] => list.filter(item => item !== id)

/** Plugin entries that are switched on but not among the loaded plugins' names. */
export const pluginsToRestore = (entries: readonly Entry[], switchedOn: readonly string[], loaded: readonly string[]): Entry[] =>
  entries.filter(entry => entry.kind === 'plugin' && switchedOn.includes(entry.id) && !loaded.includes(entry.label))

export const serversToRestore = (entries: readonly Entry[], switchedOn: readonly string[]): Entry[] =>
  entries.filter(entry => entry.kind === 'server' && switchedOn.includes(entry.id))
