/** Ids of the configured entries switched on in this conversation. */
export type SwitchedOn = string[]

/** The last parked-list note added to a prompt. */
export type Told = string

/** The context size, in tokens, at the last prompt. */
export type ContextTokens = number

declare module 'claude-code' {
  interface PluginState {
    'plugin-toggle': { switchedOn: SwitchedOn; told: Told; contextTokens: ContextTokens }
  }
}
