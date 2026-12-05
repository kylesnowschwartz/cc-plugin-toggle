# Live check fixtures

A scratch project, a throwaway plugin, and a test configuration for checking the mod in a real session without touching your own configuration.

```
cd qa/scratch-project
XDG_CONFIG_HOME="$PWD/../config" claude --plugin-dir ../test-plugin
```

The test configuration parks the throwaway plugin `pt-dummy`, `figma`, `filetree`, and the connector `claude.ai Notion`, and holds two entries that are skipped on purpose. Replace `figma`, `filetree` and the connector with a plugin and a connector that you have installed. It applies only to sessions started with that `XDG_CONFIG_HOME`.

Check after each Claude Code update:

1. The `on` and `parked` lines appear at start.
2. `/toggle` lists the four entries as parked.
3. `/toggle-pt-dummy` loads the plugin; `/pt-dummy:dummy-alpha` is offered.
4. `/toggle-notion` connects the connector.
5. After `/exit` and `claude --continue`, `/toggle` shows `pt-dummy` on.
