# cc-plugin-toggle

A Claude Code mod that keeps chosen plugins and MCP servers parked. A parked item stays installed but is not loaded into a session, so its skills, agents and tool schemas cost no context. You switch it on in the running session with `/toggle-<name>`.

![The start lines list loaded plugins with their token cost and the parked items; /toggle-figma loads Figma in the running session](docs/toggle-figma.png)

## Install

Requires Claude Code 2.1.337 or later.

From a local folder:

```
/plugin marketplace add /path/to/cc-plugin-toggle
/plugin install plugin-toggle@cc-plugin-toggle
```

From GitHub:

```
/plugin install plugin-toggle --marketplace kylesnowschwartz/cc-plugin-toggle
```

## Configure

Write `~/.config/cc-plugin-toggle/config.json` (or `$XDG_CONFIG_HOME/cc-plugin-toggle/config.json`). The mod only reads it. With no file, nothing is parked.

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
| `command` | The command that switches it | `toggle-<plugin name>`, or `toggle-<last word of the server name>` |
| `hint` | What Claude reads to know when the item is needed | the plugin's description, or the server name |
| `startLine` | Show the two lines at session start | `true` |

- An entry that is not valid, or whose command another entry already uses, is skipped with one dim line naming it.

## Use

| Command | What it does |
| --- | --- |
| `/toggle-<name>` | Switches a parked item on. Typed again, parks it. A plugin loads with a plugin reload, which the command runs itself. |
| `/toggle` | Lists each entry, whether it is on or parked, and its last known context cost. |

- A switch-on lasts for the conversation and returns when you resume it. A new session starts with everything parked.
- When a task needs a parked item, Claude tells you which command to run.
- At session start two dim lines show the loaded plugins with their token cost and the parked items.

## Limits

- Managed plugins cannot be parked.
- `/plugin` still shows a parked plugin as enabled.
- If the mod does not load, everything is on. The start lines are the sign that it loaded.
- A server parked by command stays connected until the session ends; it is parked from the next session.
- After `/clear` or a rewind, the mod parks again whatever that conversation had not switched on.
- A plugin that has its own hooks module can load before this mod has started, and then this mod cannot park it for the rest of the session: a plugin reload keeps a loaded hooks module as it is. Which of the two starts first follows the order Claude Code loads plugins in, which can change, for example after the plugin is reinstalled. `/toggle` then shows the plugin as `loaded; it cannot be parked in this session`, and one dim line says so.
- The token figure is the item's share of the skill and agent lists, as Claude Code measures them, plus the tool schemas it always loads. Parking an item lowers the total by less than that figure, because other skills take the room it frees in the skill list. For example, parking Figma (figure 2.5k) lowered the skills total by about 1k. A server's instruction text is not in the figure.
