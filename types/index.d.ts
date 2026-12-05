/** Ids of the configured entries switched on in this conversation. */
export type SwitchedOn = string[]

/** Ids of servers parked by command that stay connected until the session ends. */
export type Lingering = string[]

declare module 'claude-code' {
  interface PluginState {
    'plugin-toggle': { switchedOn: SwitchedOn; lingering: Lingering }
  }
}
