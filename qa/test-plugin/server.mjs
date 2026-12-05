// Minimal stdio MCP server with no dependencies. Name comes from argv[2].
import { createInterface } from 'node:readline'
const name = process.argv[2] ?? 'dummy'
const pad = 'This parameter exists to give the schema a visible token cost in a context breakdown. '.repeat(4)
const tools = ['ping', 'echo', 'lookup'].map(t => ({
  name: t,
  description: `${name} ${t}: throwaway tool for the toggle spike. ${pad}`,
  inputSchema: { type: 'object', properties: { text: { type: 'string', description: pad } } },
}))
const send = m => process.stdout.write(JSON.stringify(m) + '\n')
createInterface({ input: process.stdin }).on('line', line => {
  let m; try { m = JSON.parse(line) } catch { return }
  if (m.id === undefined) return
  if (m.method === 'initialize') return send({ jsonrpc: '2.0', id: m.id, result: {
    protocolVersion: m.params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} },
    serverInfo: { name, version: '0.0.1' },
    instructions: `Server ${name} is a throwaway spike server. ${pad}` } })
  if (m.method === 'tools/list') return send({ jsonrpc: '2.0', id: m.id, result: { tools } })
  if (m.method === 'tools/call') return send({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: `${name}:${m.params?.name}:ok` }] } })
  send({ jsonrpc: '2.0', id: m.id, result: {} })
})
