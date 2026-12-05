import { describe, expect, test } from 'claude-code/testing'

import { parseConfig } from '../config/config'
import { decidePlugin, decideServer, itemState, reconcile, switchOff, switchOn, unparkable } from './parking'

const { entries } = parseConfig(
  JSON.stringify({ parked: [{ plugin: 'figma@official' }, { plugin: 'miro' }, { server: 'claude.ai Notion' }] }),
)
const figma = { name: 'figma', provenance: 'figma@official' }

describe('plugins', () => {
  test('a listed plugin that is not switched on is parked', async () => {
    expect(decidePlugin(entries, [], figma).park).toBe(true)
  })

  test('a switched-on plugin loads', async () => {
    expect(decidePlugin(entries, ['figma@official'], figma).park).toBe(false)
  })

  test('an unlisted plugin loads', async () => {
    expect(decidePlugin(entries, [], { name: 'slack', provenance: 'slack@official' }).park).toBe(false)
  })

  test('the same name from another marketplace loads', async () => {
    expect(decidePlugin(entries, [], { name: 'figma', provenance: 'figma@elsewhere' }).park).toBe(false)
  })

  test('a bare-name entry matches the plugin from any marketplace and inline', async () => {
    expect(decidePlugin(entries, [], { name: 'miro', provenance: 'miro@official' }).park).toBe(true)
    expect(decidePlugin(entries, [], { name: 'miro', provenance: 'miro@inline' }).park).toBe(true)
    expect(decidePlugin(entries, ['miro'], { name: 'miro', provenance: 'miro@official' }).park).toBe(false)
  })

  test('with no configuration nothing is parked', async () => {
    expect(decidePlugin(parseConfig(undefined).entries, [], figma).park).toBe(false)
    expect(decidePlugin(parseConfig('{ broken').entries, [], figma).park).toBe(false)
  })
})

describe('servers', () => {
  test('a listed server that is not switched on is held', async () => {
    expect(decideServer(entries, [], 'claude.ai Notion').park).toBe(true)
  })

  test('a switched-on server connects', async () => {
    expect(decideServer(entries, ['claude.ai Notion'], 'claude.ai Notion').park).toBe(false)
  })

  test('an unlisted server connects', async () => {
    expect(decideServer(entries, [], 'claude.ai Jira').park).toBe(false)
  })
})

describe('the switched-on list', () => {
  test('switching on adds once, switching off removes', async () => {
    expect(switchOn(['a'], 'b')).toEqual(['a', 'b'])
    expect(switchOn(['a', 'b'], 'b')).toEqual(['a', 'b'])
    expect(switchOff(['a', 'b'], 'a')).toEqual(['b'])
  })

  test('reconcile loads what is on and missing, and parks what is loaded but not on', async () => {
    const plan = reconcile(entries, ['figma@official', 'claude.ai Notion'], { loadedPlugins: ['miro'], connectedServers: [] })
    expect(plan.toLoad.map(e => e.id)).toEqual(['figma@official'])
    expect(plan.toPark.map(e => e.id)).toEqual(['miro'])
    expect(plan.toConnect.map(e => e.id)).toEqual(['claude.ai Notion'])
  })

  test('reconcile leaves a matching session alone', async () => {
    const plan = reconcile(entries, ['figma@official', 'claude.ai Notion'], { loadedPlugins: ['figma'], connectedServers: ['claude.ai Notion'] })
    expect([plan.toLoad, plan.toPark, plan.toConnect]).toEqual([[], [], []])
  })
})

describe('the state shown', () => {
  const [figmaEntry, , notion] = entries as [(typeof entries)[0], (typeof entries)[0], (typeof entries)[0]]
  const none = { loadedPlugins: [], connectedServers: [] }

  test('comes from the switched-on list and what the session holds', async () => {
    expect(itemState(figmaEntry, ['figma@official'], { ...none, loadedPlugins: ['figma'] })).toBe('on')
    expect(itemState(figmaEntry, [], none)).toBe('parked')
    expect(itemState(figmaEntry, ['figma@official'], none)).toBe('pending')
  })

  test('a connected server that is not switched on lingers; a held one is parked', async () => {
    expect(itemState(notion, [], { ...none, connectedServers: ['claude.ai Notion'] })).toBe('lingering')
    expect(itemState(notion, [], none)).toBe('parked')
    expect(itemState(notion, ['claude.ai Notion'], { ...none, connectedServers: ['claude.ai Notion'] })).toBe('on')
  })

  test('a listed plugin still loaded though not switched on cannot be parked in this session', async () => {
    const seen = { loadedPlugins: ['figma', 'miro'], connectedServers: [] }
    expect(itemState(figmaEntry, [], seen)).toBe('unparkable')
    expect(unparkable(entries, ['miro'], seen).map(e => e.id)).toEqual(['figma@official'])
  })
})
