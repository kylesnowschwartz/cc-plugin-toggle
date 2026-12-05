import { describe, expect, test } from 'claude-code/testing'

import { configPath, parseConfig } from './config'

describe('parseConfig', () => {
  test('a missing file parks nothing and reports nothing', async () => {
    expect(parseConfig(undefined)).toEqual({ entries: [], startLine: true, problems: [] })
  })

  test('a plugin gets toggle-<plugin name> by default', async () => {
    const { entries } = parseConfig(JSON.stringify({ parked: [{ plugin: 'figma@claude-plugins-official' }] }))
    expect(entries).toEqual([{ kind: 'plugin', id: 'figma@claude-plugins-official', label: 'figma', command: 'toggle-figma' }])
  })

  test('a server gets toggle-<last word> by default', async () => {
    const { entries } = parseConfig(JSON.stringify({ parked: [{ server: 'claude.ai Notion' }, { server: 'plugin:figma:figma' }] }))
    expect(entries.map(e => e.command)).toEqual(['toggle-notion', 'toggle-figma'])
  })

  test('a given command and hint are kept', async () => {
    const { entries } = parseConfig(JSON.stringify({ parked: [{ server: 'claude.ai Jira', command: 'toggle-jira', hint: 'Jira issues' }] }))
    expect(entries[0]).toEqual({ kind: 'server', id: 'claude.ai Jira', label: 'claude.ai Jira', command: 'toggle-jira', hint: 'Jira issues' })
  })

  test('a duplicate command is skipped with one line', async () => {
    const config = parseConfig(JSON.stringify({ parked: [{ plugin: 'figma@a' }, { server: 'plugin:figma:figma' }] }))
    expect(config.entries.map(e => e.id)).toEqual(['figma@a'])
    expect(config.problems.length).toBe(1)
    expect(config.problems[0]).toBe('entry 2 (server plugin:figma:figma) skipped: the command /toggle-figma is already taken')
  })

  test('a malformed entry is skipped with one line naming it', async () => {
    const config = parseConfig(JSON.stringify({ parked: [{ plugin: 'a', server: 'b' }, 'figma', { plugin: 'ok' }, { plugin: 'x', command: 'Bad Name' }] }))
    expect(config.entries.map(e => e.id)).toEqual(['ok'])
    expect(config.problems.length).toBe(3)
    expect(config.problems[0]).toBe('entry 1 (plugin a) skipped: it needs exactly one of "plugin" or "server"')
    expect(config.problems[1]).toBe('entry 2 skipped: it is not an object')
  })

  test('a command must be toggle-<letters, digits, hyphens>, given or by default', async () => {
    const config = parseConfig(
      JSON.stringify({ parked: [{ plugin: 'x', command: 'clear' }, { plugin: 'Odd_Name@m' }, { plugin: 'y', command: 'toggle-y2' }] }),
    )
    expect(config.entries.map(e => e.command)).toEqual(['toggle-y2'])
    expect(config.problems.length).toBe(2)
    expect(config.problems[0]).toContain('/clear')
    expect(config.problems[1]).toContain('/toggle-odd_name')
  })

  test('text that is not JSON parks nothing and says so', async () => {
    const config = parseConfig('{ nope')
    expect(config.entries).toEqual([])
    expect(config.problems.length).toBe(1)
  })

  test('startLine false turns the lines off', async () => {
    expect(parseConfig('{"startLine": false}').startLine).toBe(false)
  })
})

describe('configPath', () => {
  test('uses XDG_CONFIG_HOME when set, else ~/.config', async () => {
    expect(configPath('/home/k', undefined)).toBe('/home/k/.config/cc-plugin-toggle/config.json')
    expect(configPath('/home/k', '/xdg/')).toBe('/xdg/cc-plugin-toggle/config.json')
    expect(configPath(undefined, undefined)).toBeUndefined()
  })
})
