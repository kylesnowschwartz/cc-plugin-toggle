import type { Entry } from '../config/config'
import { formatTokens } from './tokens'

/** The parts of the context breakdown that make an item's always-on cost. */
export type Breakdown = {
  skills?: { skillFrontmatter: readonly { pluginName?: string; tokens: number }[] }
  agents: readonly { agentType: string; source: string; tokens: number }[]
  mcpTools: readonly { serverName: string; tokens: number; isLoaded: boolean }[]
}

/** A server as tool names spell it: `claude.ai Pixel` → `claude_ai_Pixel`, `plugin:figma:figma` → `plugin_figma_figma`. */
export const toolServerName = (server: string): string => server.replace(/[^A-Za-z0-9_-]/g, '_')

export type Costs = {
  /** Always-on tokens of each plugin by its name: skills, agents and loaded tool schemas of its servers. */
  plugins: Map<string, number>
  /** Always-on tokens of each server's loaded tool schemas, by the tool-name spelling. */
  servers: Map<string, number>
}

const add = (map: Map<string, number>, key: string, tokens: number): void => {
  map.set(key, (map.get(key) ?? 0) + tokens)
}

/** Splits the breakdown by plugin and by server. `pluginNames` are the loaded plugins, to own their servers' tools. */
export const attribute = (breakdown: Breakdown, pluginNames: readonly string[]): Costs => {
  const plugins = new Map<string, number>()
  const servers = new Map<string, number>()
  for (const skill of breakdown.skills?.skillFrontmatter ?? []) if (skill.pluginName) add(plugins, skill.pluginName, skill.tokens)
  for (const agent of breakdown.agents) {
    const owner = agent.agentType.split(':')[0]
    if (agent.source === 'plugin' && owner && agent.agentType.includes(':')) add(plugins, owner, agent.tokens)
  }
  const byPrefix = [...pluginNames].sort((a, b) => b.length - a.length).map(name => [name, `plugin_${toolServerName(name)}_`] as const)
  for (const tool of breakdown.mcpTools) {
    if (!tool.isLoaded) continue
    add(servers, tool.serverName, tool.tokens)
    const owner = byPrefix.find(([, prefix]) => tool.serverName.startsWith(prefix))
    if (owner) add(plugins, owner[0], tool.tokens)
  }
  return { plugins, servers }
}

/** An entry's always-on cost, or undefined when the breakdown does not show it. */
export const entryCost = (entry: Entry, costs: Costs): number | undefined =>
  entry.kind === 'plugin' ? costs.plugins.get(entry.label) : costs.servers.get(toolServerName(entry.id))

const SHOWN = 5

/** The two start lines: loaded plugins by cost, then the parked items with their last measured cost. */
export const startLines = (
  loaded: readonly { name: string; tokens: number }[],
  parked: readonly { label: string; tokens: number | undefined }[],
): [string, string] => {
  const ranked = [...loaded].sort((a, b) => b.tokens - a.tokens)
  const shown = ranked.slice(0, SHOWN).map(item => `${item.name} ${formatTokens(item.tokens)}`)
  const rest = ranked.slice(SHOWN)
  if (rest.length > 0) shown.push(`${rest.length} more ${formatTokens(rest.reduce((sum, item) => sum + item.tokens, 0))}`)
  const onLine = `on:      ${shown.length > 0 ? shown.join(' · ') : 'no plugins'}`
  const parkedLine =
    parked.length === 0
      ? 'parked:  nothing'
      : `parked:  ${parked.map(item => (item.tokens === undefined ? item.label : `${item.label} (${formatTokens(item.tokens)})`)).join(' · ')}     /toggle-<name> to switch on`
  return [onLine, parkedLine]
}
