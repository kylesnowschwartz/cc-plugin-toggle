import type { EngineInterface } from 'claude-code'

import type { Seen } from './parking'

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []

/** The entry ids switched on in this conversation. */
export async function readSwitchedOn($: EngineInterface): Promise<string[]> {
  const { value } = await $.state.get({ plugin: 'plugin-toggle', key: 'switchedOn' })
  return strings(value)
}

/** Keeps the list with the transcript, so a resume or fork gets it back. */
export async function writeSwitchedOn($: EngineInterface, list: string[]): Promise<void> {
  await $.state.set({ plugin: 'plugin-toggle', key: 'switchedOn' }, list, { lasts: 'transcript' })
}

/** The plugins loaded and the servers connected in the session now, as the engine lists them. */
export async function readSeen($: EngineInterface): Promise<Seen> {
  const [plugins, servers] = await Promise.all([
    $.state.get({ plugin: 'engine', key: 'plugins' }),
    $.state.get({ plugin: 'engine', key: 'servers' }),
  ])
  return {
    loadedPlugins: (plugins.value ?? []).filter(plugin => plugin.state === 'enabled').map(plugin => plugin.name),
    connectedServers: (servers.value ?? []).filter(server => server.state === 'connected').map(server => server.name),
  }
}
