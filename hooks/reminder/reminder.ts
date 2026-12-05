/** One parked item as the agent reads it. */
export type ParkedItem = { label: string; command: string; hint: string }

export const ALL_ON_NOTE = 'Parked plugins and servers: none. Everything listed earlier as parked is loaded now.'

export const parkedNote = (items: readonly ParkedItem[]): string =>
  [
    'Parked plugins and servers: these are installed but not loaded in this session.',
    'If the task needs one, do not try without it and do not look for a substitute: tell the user to run its command.',
    'The command loads it and reloads plugins by itself; no other command is needed.',
    ...items.map(item => `- ${item.label}: ${item.hint}. Command: /${item.command}`),
  ].join('\n')

/** A prompt as `prompt.submit` gives it: whether it is a slash command, and where it came from. */
export type PromptSeen = { isCommand: boolean; originKind: string | undefined }

/**
 * The note to add to this prompt, or undefined for none. A note goes with the
 * first typed prompt and again only when the parked list changed since the last
 * note sent (`told`); once all is on after a note, one closing note says so.
 */
export const reminderFor = (prompt: PromptSeen, items: readonly ParkedItem[], told: string | undefined): string | undefined => {
  if (prompt.originKind !== 'composer' || prompt.isCommand) return undefined
  if (items.length === 0) return told === undefined || told === ALL_ON_NOTE ? undefined : ALL_ON_NOTE
  const note = parkedNote(items)
  return note === told ? undefined : note
}

/**
 * Whether the context shrank since the last prompt, which only a compaction
 * or a rewind does, so the parked list must be sent again: a fall of more
 * than a tenth.
 */
export const wasCompacted = (lastTokens: number | undefined, tokens: number): boolean =>
  lastTokens !== undefined && tokens < lastTokens * 0.9
