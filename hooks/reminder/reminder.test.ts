import { describe, expect, test } from 'claude-code/testing'

import { ALL_ON_NOTE, wasCompacted, parkedNote, reminderFor } from './reminder'

const figma = { label: 'figma', command: 'toggle-figma', hint: 'Figma files, design to code' }
const notion = { label: 'claude.ai Notion', command: 'toggle-notion', hint: 'Notion pages and databases' }
const typed = (_text: string) => ({ isCommand: false, originKind: 'composer' })
const command = { isCommand: true, originKind: 'composer' }

describe('reminderFor', () => {
  test('the first typed prompt carries the parked list', async () => {
    const note = reminderFor(typed('make a mockup'), [figma, notion], undefined)
    expect(note).toBe(parkedNote([figma, notion]))
    expect(note).toContain('- figma: Figma files, design to code. Command: /toggle-figma')
    expect(note).toContain('reloads plugins by itself')
  })

  test('the second prompt carries nothing when the list is the same', async () => {
    expect(reminderFor(typed('again'), [figma, notion], parkedNote([figma, notion]))).toBeUndefined()
  })

  test('a prompt after a toggle carries the new list', async () => {
    expect(reminderFor(typed('next'), [notion], parkedNote([figma, notion]))).toBe(parkedNote([notion]))
  })

  test('a slash command carries nothing', async () => {
    expect(reminderFor(command, [figma], undefined)).toBeUndefined()
  })

  test('a prompt that did not come from the composer carries nothing', async () => {
    expect(reminderFor({ isCommand: false, originKind: 'sdk' }, [figma], undefined)).toBeUndefined()
  })

  test('once all is on after a note, one note says so, then nothing', async () => {
    expect(reminderFor(typed('go'), [], parkedNote([figma]))).toBe(ALL_ON_NOTE)
    expect(reminderFor(typed('go'), [], ALL_ON_NOTE)).toBeUndefined()
  })

  test('nothing parked and nothing sent before means no note', async () => {
    expect(reminderFor(typed('go'), [], undefined)).toBeUndefined()
  })
})

describe('a compaction', () => {
  test('is a fall to under half the context size at the last prompt', async () => {
    expect(wasCompacted(80_000, 12_000)).toBe(true)
    expect(wasCompacted(80_000, 60_000)).toBe(true)
    expect(wasCompacted(80_000, 76_000)).toBe(false)
    expect(wasCompacted(80_000, 95_000)).toBe(false)
  })

  test('is not seen at the first prompt', async () => {
    expect(wasCompacted(undefined, 12_000)).toBe(false)
    expect(wasCompacted(undefined, undefined)).toBe(false)
  })

  test('is seen when a compacted session has no size yet', async () => {
    expect(wasCompacted(97_000, undefined)).toBe(true)
    expect(wasCompacted(0, 78_000)).toBe(false)
  })
})
