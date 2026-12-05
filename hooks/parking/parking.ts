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

/** What the engine has in the session now: loaded plugins by name, connected servers by name. */
export type Seen = { loadedPlugins: readonly string[]; connectedServers: readonly string[] }

/**
 * An entry's state, from the switched-on list and what the session holds:
 * `on`, `parked`, `pending` (switched on, not loaded or connected yet), or
 * `lingering` (a server that is connected but not switched on; it goes at the end of the session),
 * or `unparkable` (a plugin that is loaded but not switched on: the plugin reload did not unload it).
 */
export type ItemState = 'on' | 'parked' | 'pending' | 'lingering' | 'unparkable'

export const itemState = (entry: Entry, switchedOn: readonly string[], seen: Seen): ItemState => {
  const isOn = switchedOn.includes(entry.id)
  const isPresent = entry.kind === 'plugin' ? seen.loadedPlugins.includes(entry.label) : seen.connectedServers.includes(entry.id)
  if (isOn) return isPresent ? 'on' : 'pending'
  if (!isPresent) return 'parked'
  return entry.kind === 'server' ? 'lingering' : 'unparkable'
}

/** Listed plugins that are loaded though not switched on. */
export const unparkable = (entries: readonly Entry[], switchedOn: readonly string[], seen: Seen): Entry[] =>
  entries.filter(entry => entry.kind === 'plugin' && itemState(entry, switchedOn, seen) === 'unparkable')

/** The dim line for a plugin that a reload did not unload. */
export const unparkableLine = (entry: Entry): string =>
  `${entry.label} is still loaded: it loaded before ${MOD} could park it, so it cannot be parked in this session.`

/** What to do so the session matches the switched-on list. */
export type Reconcile = {
  /** Switched-on plugins that are not loaded. */
  toLoad: Entry[]
  /** Loaded plugins that are not switched on. */
  toPark: Entry[]
  /** Switched-on servers that are not connected. */
  toConnect: Entry[]
}

export const reconcile = (entries: readonly Entry[], switchedOn: readonly string[], seen: Seen): Reconcile => {
  const plugins = entries.filter(entry => entry.kind === 'plugin')
  const servers = entries.filter(entry => entry.kind === 'server')
  const isOn = (entry: Entry) => switchedOn.includes(entry.id)
  return {
    toLoad: plugins.filter(entry => isOn(entry) && !seen.loadedPlugins.includes(entry.label)),
    toPark: plugins.filter(entry => !isOn(entry) && seen.loadedPlugins.includes(entry.label)),
    toConnect: servers.filter(entry => isOn(entry) && !seen.connectedServers.includes(entry.id)),
  }
}
