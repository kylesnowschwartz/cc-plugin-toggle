import type { Entry } from '../config/config'
import { formatTokens, type ItemCost } from './tokens'

/** The parts of the context breakdown that make an item's always-on cost. */
export type Breakdown = {
  skills?: { skillFrontmatter: readonly { pluginName?: string; tokens: number }[] }
  agents: readonly { agentType: string; source: string; tokens: number }[]
  mcpTools: readonly { serverName: string; tokens: number; isLoaded: boolean }[]
}

/** A server as tool names spell it: `claude.ai Notion` → `claude_ai_Notion`, `plugin:figma:figma` → `plugin_figma_figma`. */
export const toolServerName = (server: string): string => server.replace(/[^A-Za-z0-9_-]/g, '_')

export type Costs = {
  /** Always-on tokens of each plugin by its name: skills, agents and loaded tool schemas of its servers. */
  plugins: Map<string, number>
  /** Always-on tokens of each server's loaded tool schemas, by the tool-name spelling. */
  servers: Map<string, number>
  /** Tokens of tool schemas loaded only when used, by plugin and by server. */
  onDemandPlugins: Map<string, number>
  onDemandServers: Map<string, number>
}

const add = (map: Map<string, number>, key: string, tokens: number): void => {
  map.set(key, (map.get(key) ?? 0) + tokens)
}

/** Splits the breakdown by plugin and by server. `pluginNames` are the loaded plugins, to own their servers' tools. */
export const attribute = (breakdown: Breakdown, pluginNames: readonly string[]): Costs => {
  const plugins = new Map<string, number>()
  const servers = new Map<string, number>()
  const onDemandPlugins = new Map<string, number>()
  const onDemandServers = new Map<string, number>()
  for (const skill of breakdown.skills?.skillFrontmatter ?? []) if (skill.pluginName) add(plugins, skill.pluginName, skill.tokens)
  for (const agent of breakdown.agents) {
    const owner = agent.agentType.split(':')[0]
    if (agent.source === 'plugin' && owner && agent.agentType.includes(':')) add(plugins, owner, agent.tokens)
  }
  const byPrefix = [...pluginNames].sort((a, b) => b.length - a.length).map(name => [name, `plugin_${toolServerName(name)}_`] as const)
  for (const tool of breakdown.mcpTools) {
    const owner = byPrefix.find(([, prefix]) => tool.serverName.startsWith(prefix))
    add(tool.isLoaded ? servers : onDemandServers, tool.serverName, tool.tokens)
    if (owner) add(tool.isLoaded ? plugins : onDemandPlugins, owner[0], tool.tokens)
  }
  return { plugins, servers, onDemandPlugins, onDemandServers }
}

/** An entry's cost as the breakdown shows it; zero for what it does not list. */
export const entryCost = (entry: Entry, costs: Costs): ItemCost => {
  const key = entry.kind === 'plugin' ? entry.label : toolServerName(entry.id)
  const [always, onDemand] = entry.kind === 'plugin' ? [costs.plugins, costs.onDemandPlugins] : [costs.servers, costs.onDemandServers]
  return { alwaysOn: always.get(key) ?? 0, onDemand: onDemand.get(key) ?? 0 }
}

const SHOWN = 5

/** The two start lines: loaded plugins by cost, then the name of each parked item as its toggle command spells it. */
export const startLines = (
  loaded: readonly { name: string; tokens: number }[],
  parkedNames: readonly string[],
): [string, string] => {
  const ranked = [...loaded].sort((a, b) => b.tokens - a.tokens)
  const shown = ranked.slice(0, SHOWN).map(item => `${item.name} ${formatTokens(item.tokens)}`)
  const rest = ranked.slice(SHOWN)
  if (rest.length > 0) shown.push(`${rest.length} more ${formatTokens(rest.reduce((sum, item) => sum + item.tokens, 0))}`)
  const onLine = `on      ${shown.length > 0 ? shown.join(' · ') : 'no plugins'}`
  const parkedLine = `parked  ${parkedNames.length > 0 ? parkedNames.join(' · ') : 'nothing'}`
  return [onLine, parkedLine]
}
