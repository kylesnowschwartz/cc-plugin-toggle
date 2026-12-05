import { describe, expect, test } from 'claude-code/testing'

import { parseConfig } from '../config/config'
import { connectedText, listing, reloadFailedLine, reloadLine, reloadOutcome, reloadSentence, toggle } from './commands'

const { entries } = parseConfig(JSON.stringify({ parked: [{ plugin: 'figma@official' }, { server: 'claude.ai Pixel' }] }))
const [figma, pixel] = entries as [(typeof entries)[0], (typeof entries)[0]]

describe('a plugin toggle', () => {
  test('switches a parked plugin on and reloads', async () => {
    expect(toggle(figma, [])).toEqual({
      switchedOn: ['figma@official'],
      effect: 'reload',
      text: 'figma is loading (plugins reload now).',
    })
  })

  test('parks a switched-on plugin and reloads', async () => {
    const change = toggle(figma, ['figma@official', 'claude.ai Pixel'])
    expect(change.switchedOn).toEqual(['claude.ai Pixel'])
    expect(change.effect).toBe('reload')
    expect(change.text).toBe('figma is parked again (plugins reload now).')
  })
})

describe('a server toggle', () => {
  test('switches a parked server on and connects it', async () => {
    const change = toggle(pixel, [])
    expect(change).toEqual({ switchedOn: ['claude.ai Pixel'], effect: 'connect', text: 'claude.ai Pixel is connecting.' })
    expect(connectedText(pixel, { isConnected: true })).toBe('claude.ai Pixel is connected.')
  })

  test('parks a connected server from the next session', async () => {
    expect(toggle(pixel, ['claude.ai Pixel'])).toEqual({
      switchedOn: [],
      effect: 'none',
      text: 'claude.ai Pixel stays connected until this session ends; it is parked from the next session.',
    })
  })
})

describe('the listing', () => {
  test('shows each entry with its state and cost', async () => {
    expect(listing(entries, ['figma@official'], { loadedPlugins: ['figma'], connectedServers: [] }, new Map([['figma@official', { alwaysOn: 2468, onDemand: 0 }], ['claude.ai Pixel', { alwaysOn: 0, onDemand: 834 }]]))).toBe(
      '/toggle-figma  figma: on, 2.5k tokens always on\n/toggle-pixel  claude.ai Pixel: parked (0 always on when loaded, 834 on demand)',
    )
    expect(listing(entries, [], { loadedPlugins: [], connectedServers: ['claude.ai Pixel'] }, new Map())).toContain('claude.ai Pixel: on until this session ends')
  })

  test('a parked item never measured says so', async () => {
    expect(listing(entries, [], { loadedPlugins: [], connectedServers: [] }, new Map())).toContain('figma: parked (cost not measured yet)')
  })

  test('says so when nothing is parked', async () => {
    expect(listing([], [], { loadedPlugins: [], connectedServers: [] }, new Map())).toContain('Nothing is parked')
  })
})

test('the reload line carries the tokens', async () => {
  expect(reloadLine(figma, true, 'Reloaded: 27 plugins', 2500)).toBe('figma loaded (+2.5k tokens always on). Reloaded: 27 plugins')
  expect(reloadLine(figma, false, 'Reloaded: 26 plugins', undefined)).toBe('figma parked. Reloaded: 26 plugins')
})

describe('a failed effect', () => {
  test('a server that does not connect stays parked and the reason is shown', async () => {
    expect(connectedText(pixel, { isConnected: false, message: 'needs auth' })).toBe('claude.ai Pixel did not connect, so it stays parked: needs auth')
  })

  test('a reload with a non-zero exit is a failure with its text as the reason', async () => {
    expect(reloadOutcome({ text: 'Reloaded: 3 plugins' })).toEqual({ ok: true, text: 'Reloaded: 3 plugins' })
    expect(reloadOutcome({ text: 'refused', exitCode: 1 })).toEqual({ ok: false, reason: 'refused' })
    expect(reloadFailedLine(figma, true, 'refused')).toBe('The plugin reload failed, so figma stays parked: refused')
  })
})

test('after a reload only the Reloaded sentence of the engine is shown', async () => {
  const text = 'Reloaded: 26 plugins · 46 skills · 0 plugin LSP servers\ufffd`plugin-toggle@cc-plugin-toggle` re-read from its folder'
  expect(reloadSentence(text)).toBe('Reloaded: 26 plugins · 46 skills · 0 plugin LSP servers')
  expect(reloadSentence('Reloaded: 3 plugins\n  plugin-toggle re-read')).toBe('Reloaded: 3 plugins')
  expect(reloadSentence('nothing to say')).toBe('')
})
