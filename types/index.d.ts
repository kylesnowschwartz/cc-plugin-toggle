/** Ids of the configured entries switched on in this conversation. */
export type SwitchedOn = string[]

declare module 'claude-code' {
  interface PluginState {
    'plugin-toggle': { switchedOn: SwitchedOn }
  }
}
