/** One parked item from the configuration file. */
export type Entry = {
  kind: 'plugin' | 'server'
  /** The plugin as written (`<name>@<marketplace>` or a bare name), or the server as `/mcp` lists it. */
  id: string
  /** What the person reads: the plugin's bare name, or the server name. */
  label: string
  /** The slash command, without the slash. */
  command: string
  /** What the agent reads to know when the item is needed; absent means use the default. */
  hint?: string
}

export type Config = {
  entries: Entry[]
  startLine: boolean
  /** One line for each entry that was skipped, naming it and the reason. */
  problems: string[]
}

export const EMPTY_CONFIG: Config = { entries: [], startLine: true, problems: [] }

/** Every command is `toggle-<lowercase letters, digits, hyphens>`, so none can take a built-in's name. */
const COMMAND_SHAPE = /^toggle-[a-z0-9][a-z0-9-]*$/

/** `figma@claude-plugins-official` → `figma`. */
export const pluginName = (id: string): string => id.split('@')[0] ?? id

/** The default command for a server: `claude.ai Notion` → `toggle-notion`, `plugin:figma:figma` → `toggle-figma`. */
export const serverSlug = (server: string): string => {
  const words = server.toLowerCase().split(/[^a-z0-9-]+/).filter(Boolean)
  return words[words.length - 1] ?? 'server'
}

export const defaultCommand = (kind: Entry['kind'], id: string): string =>
  kind === 'plugin' ? `toggle-${pluginName(id).toLowerCase()}` : `toggle-${serverSlug(id)}`

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** `entry 4 (plugin figma@official)`, or `entry 5` when the entry names nothing readable. */
const entryName = (raw: unknown, position: number): string => {
  if (isRecord(raw))
    for (const kind of ['plugin', 'server'] as const) {
      const id = raw[kind]
      if (typeof id === 'string' && id.trim() !== '') return `entry ${position} (${kind} ${id.trim()})`
    }
  return `entry ${position}`
}

const readEntry = (raw: unknown): Entry | string => {
  if (!isRecord(raw)) return 'it is not an object'
  const { plugin, server, command, hint } = raw
  const hasPlugin = plugin !== undefined
  const hasServer = server !== undefined
  if (hasPlugin === hasServer) return 'it needs exactly one of "plugin" or "server"'
  const id = hasPlugin ? plugin : server
  if (typeof id !== 'string' || id.trim() === '') return `"${hasPlugin ? 'plugin' : 'server'}" must be a non-empty string`
  if (command !== undefined && typeof command !== 'string') return '"command" must be a string'
  if (hint !== undefined && typeof hint !== 'string') return '"hint" must be a string'
  const kind = hasPlugin ? 'plugin' : 'server'
  const trimmed = id.trim()
  const chosen = typeof command === 'string' ? command : defaultCommand(kind, trimmed)
  if (!COMMAND_SHAPE.test(chosen))
    return `the command /${chosen} must be toggle- followed by lowercase letters, digits and hyphens; set "command" to one`
  return {
    kind,
    id: trimmed,
    label: kind === 'plugin' ? pluginName(trimmed) : trimmed,
    command: chosen,
    ...(typeof hint === 'string' && hint.trim() !== '' ? { hint: hint.trim() } : {}),
  }
}

/** Reads the configuration file's text; `undefined` (no file) parks nothing. */
export const parseConfig = (text: string | undefined): Config => {
  if (text === undefined) return EMPTY_CONFIG
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return { ...EMPTY_CONFIG, problems: [`config.json is not valid JSON: ${(error as Error).message}`] }
  }
  if (!isRecord(raw)) return { ...EMPTY_CONFIG, problems: ['config.json must hold an object'] }
  const problems: string[] = []
  const startLine = raw.startLine === undefined ? true : raw.startLine !== false
  if (raw.startLine !== undefined && typeof raw.startLine !== 'boolean') problems.push('"startLine" must be true or false; it is left on')
  const list = raw.parked ?? []
  if (!Array.isArray(list)) return { entries: [], startLine, problems: [...problems, '"parked" must be a list'] }
  const entries: Entry[] = []
  const seenCommands = new Set<string>(['toggle'])
  const seenIds = new Set<string>()
  for (const [index, item] of list.entries()) {
    const name = entryName(item, index + 1)
    const entry = readEntry(item)
    if (typeof entry === 'string') {
      problems.push(`${name} skipped: ${entry}`)
      continue
    }
    const key = `${entry.kind}:${entry.id}`
    if (seenIds.has(key)) {
      problems.push(`${name} skipped: it is listed twice`)
      continue
    }
    if (seenCommands.has(entry.command)) {
      problems.push(`${name} skipped: the command /${entry.command} is already taken`)
      continue
    }
    seenIds.add(key)
    seenCommands.add(entry.command)
    entries.push(entry)
  }
  return { entries, startLine, problems }
}

/** Where the person keeps the file. */
export const configPath = (home: string | undefined, xdgConfigHome: string | undefined): string | undefined => {
  const base = xdgConfigHome && xdgConfigHome.trim() !== '' ? xdgConfigHome : home ? `${home}/.config` : undefined
  return base === undefined ? undefined : `${base.replace(/\/+$/, '')}/cc-plugin-toggle/config.json`
}
