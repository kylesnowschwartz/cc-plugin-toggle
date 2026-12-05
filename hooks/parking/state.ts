import type { EngineInterface } from 'claude-code'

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

/** Servers parked by command that stay connected until this session ends. */
export async function readLingering($: EngineInterface): Promise<string[]> {
  const { value } = await $.state.get({ plugin: 'plugin-toggle', key: 'lingering' })
  return strings(value)
}

export async function writeLingering($: EngineInterface, list: string[]): Promise<void> {
  await $.state.set({ plugin: 'plugin-toggle', key: 'lingering' }, list)
}
