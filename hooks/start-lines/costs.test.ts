import { describe, expect, test } from 'claude-code/testing'

import { parseConfig } from '../config/config'
import { attribute, entryCost, startLines, toolServerName } from './costs'
import { formatTokens } from './tokens'

const breakdown = {
  skills: {
    skillFrontmatter: [
      { pluginName: 'figma', tokens: 900 },
      { pluginName: 'figma', tokens: 100 },
      { pluginName: 'slack', tokens: 300 },
      { tokens: 50 },
    ],
  },
  agents: [
    { agentType: 'figma:designer', source: 'plugin', tokens: 200 },
    { agentType: 'my-agent', source: 'userSettings', tokens: 70 },
  ],
  mcpTools: [
    { serverName: 'plugin_figma_figma', tokens: 1200, isLoaded: true },
    { serverName: 'plugin_figma_figma', tokens: 5000, isLoaded: false },
    { serverName: 'claude_ai_Pixel', tokens: 400, isLoaded: true },
  ],
}

describe('cost attribution', () => {
  test('a plugin owns its skills, agents and loaded server schemas; deferred schemas do not count', async () => {
    const costs = attribute(breakdown, ['figma', 'slack'])
    expect(costs.plugins.get('figma')).toBe(2400)
    expect(costs.plugins.get('slack')).toBe(300)
    expect(costs.servers.get('plugin_figma_figma')).toBe(1200)
  })

  test('a server entry is found under the tool-name spelling', async () => {
    expect(toolServerName('claude.ai Pixel')).toBe('claude_ai_Pixel')
    expect(toolServerName('plugin:figma:figma')).toBe('plugin_figma_figma')
    const { entries } = parseConfig(JSON.stringify({ parked: [{ server: 'claude.ai Pixel' }, { plugin: 'figma@official' }, { server: 'plugin:figma:figma', command: 'toggle-ff' }] }))
    const costs = attribute(breakdown, ['figma'])
    expect(entries.map(entry => entryCost(entry, costs))).toEqual([
      { alwaysOn: 400, onDemand: 0 },
      { alwaysOn: 2400, onDemand: 5000 },
      { alwaysOn: 1200, onDemand: 5000 },
    ])
  })
})

describe('formatTokens', () => {
  test('writes thousands with one decimal and small figures whole', async () => {
    expect(formatTokens(340)).toBe('340')
    expect(formatTokens(2468)).toBe('2.5k')
    expect(formatTokens(2000)).toBe('2k')
    expect(formatTokens(123456)).toBe('123k')
  })
})

describe('startLines', () => {
  test('ranks the five largest plugins and sums the rest', async () => {
    const loaded = [
      { name: 'a', tokens: 100 },
      { name: 'b', tokens: 2100 },
      { name: 'c', tokens: 1600 },
      { name: 'd', tokens: 1100 },
      { name: 'e', tokens: 900 },
      { name: 'f', tokens: 800 },
      { name: 'g', tokens: 340 },
    ]
    const [on, parked] = startLines(loaded, [
      { label: 'figma', cost: { alwaysOn: 2500, onDemand: 0 } },
      { label: 'claude.ai Pixel', cost: { alwaysOn: 0, onDemand: 834 } },
      { label: 'claude.ai Jira', cost: undefined },
    ])
    expect(on).toBe('on:      b 2.1k · c 1.6k · d 1.1k · e 900 · f 800 · 2 more 440')
    expect(parked).toBe('parked (tokens each adds when on):  figma 2.5k · claude.ai Pixel 0 · not measured yet: claude.ai Jira     /toggle-<name> to switch on')
  })

  test('says nothing is parked when the list is empty', async () => {
    expect(startLines([], [])).toEqual(['on:      no plugins', 'parked:  nothing'])
  })
})
