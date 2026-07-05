import type { ConfigCenterMcpTemplate } from "./types";

export const CONFIG_CENTER_MCP_TEMPLATES: ConfigCenterMcpTemplate[] = [
  {
    id: "session-search",
    label: "Agent Session Search",
    serverName: "agent-session-search",
    command: "node",
    args: ["bin/agent-session-search-mcp.mjs"],
    transport: "stdio",
    supportedAgents: ["codex", "claude"],
    runtimeBinding: {
      kind: "node-entrypoint",
      entrypoint: "bin/agent-session-search-mcp.mjs",
    },
  },
  {
    id: "filesystem",
    label: "Filesystem",
    serverName: "filesystem",
    command: "npx",
    args: ["@modelcontextprotocol/server-filesystem"],
    transport: "stdio",
    supportedAgents: ["codex", "claude"],
    runtimeBinding: {
      kind: "literal",
    },
  },
  {
    id: "github",
    label: "GitHub",
    serverName: "github",
    command: "npx",
    args: ["@modelcontextprotocol/server-github"],
    transport: "stdio",
    supportedAgents: ["codex", "claude"],
    runtimeBinding: {
      kind: "literal",
    },
  },
];
