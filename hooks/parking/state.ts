import type { EngineInterface } from 'claude-code'

/** The entry ids switched on in this conversation. */
export async function readSwitchedOn($: EngineInterface): Promise<string[]> {
  const { value } = await $.state.get({ plugin: 'plugin-toggle', key: 'switchedOn' })
  return value ?? []
}

/** Keeps the list with the transcript, so a resume or fork gets it back. */
export async function writeSwitchedOn($: EngineInterface, list: string[]): Promise<void> {
  await $.state.set({ plugin: 'plugin-toggle', key: 'switchedOn' }, list, { lasts: 'transcript' })
}
