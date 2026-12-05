# cc-plugin-toggle

cc-plugin-toggle is a Claude Code mod, which is a plugin that changes how Claude Code itself works. It keeps chosen plugins and MCP servers parked. A parked item stays installed, but Claude Code does not load it into a session. Its skills, agents and tool schemas then take no room in Claude's context. You switch it on in the running session with `/toggle-<name>`.

![A Claude Code session. Two lines at the start list the loaded plugins with their token cost and the parked plugins figma and miro. /toggle-figma loads Figma, and /toggle lists the two entries.](docs/toggle-figma.png)

## Requirements

- Claude Code 2.1.337 or later.
- At least one installed plugin or connected MCP server to park.

## Install

Run these in Claude Code:

```
/plugin marketplace add kylesnowschwartz/cc-plugin-toggle
/plugin install plugin-toggle@cc-plugin-toggle
```

## Configure

Write `~/.config/cc-plugin-toggle/config.json` (or `$XDG_CONFIG_HOME/cc-plugin-toggle/config.json`), then start a new session. The mod only reads the file. With no file, nothing is parked.

```json
{
  "parked": [
    { "plugin": "figma@claude-plugins-official", "hint": "Figma files, design to code" },
    { "server": "claude.ai Jira", "command": "toggle-jira", "hint": "Jira issues" }
  ],
  "startLine": true
}
```

| Field | Meaning | Default |
| --- | --- | --- |
| `plugin` | A plugin as `<name>@<marketplace>`, or a bare name | |
| `server` | An MCP server, spelled as `/mcp` lists it | |
| `command` | The command that switches the item. It is `toggle-` followed by lowercase letters, digits and hyphens. | `toggle-<plugin name>`, or `toggle-<last word of the server name>` |
| `hint` | Tells Claude when a task needs the item | the plugin's description, or the server name |
| `startLine` | Show the two lines at session start | `true` |

- Each entry has exactly one of `plugin` or `server`.
- The mod skips an entry that is not valid, or whose command another entry already uses. One dim line names the skipped entry.

## Use

| Command | What it does |
| --- | --- |
| `/toggle-<name>` | Switches a parked item on. Typed again, parks it. A plugin loads with a plugin reload (`/reload-plugins`), which the command runs itself. |
| `/toggle` | Lists each entry, whether it is on or parked, and its last measured context cost. |

- A switch-on lasts for the conversation, and returns when you resume that conversation with `claude --continue` or `claude --resume`. A new conversation starts with everything parked.
- When a task needs a parked item, Claude tells you which command to run.
- At session start two dim lines show the loaded plugins and the parked items. The `on` line lists the five plugins that cost the most tokens and sums the rest.

## Limits

- A plugin that your organization requires cannot be parked.
- `/plugin` still shows a parked plugin as enabled.
- If the mod does not load, everything is on. The start lines are the sign that it loaded.
- A server that you park with `/toggle-<name>` stays connected until you exit Claude Code. It is parked from the next start.
- After `/clear` or a rewind, the mod makes the session match the conversation that is left. Items that this conversation switched on stay on, and the rest are parked again.
- A plugin that is itself a mod can load before this mod starts. This mod then cannot park it in that session, and `/toggle` shows it as `loaded; it cannot be parked in this session`.
- The token figure is the item's share of the skill and agent lists, plus its tool schemas that Claude Code always loads. A parked item frees less than its figure. Other skills take the room that it leaves in the skill list. A server's instruction text is not in the figure.
