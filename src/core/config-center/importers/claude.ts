import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadClaudeApiConfigDefaults } from "../../claude-profile";
import type {
  ConfigCenterImportedAgentState,
  ConfigCenterMcpServerEntry,
} from "../types";

export async function importClaudeUserConfig(options: {
  claudeHome: string;
  homeDir: string;
  importedAt?: number;
}): Promise<ConfigCenterImportedAgentState> {
  const importedAt = options.importedAt ?? Date.now();
  const defaults = await loadClaudeApiConfigDefaults(options.claudeHome);
  const providerId = defaults.activeProvider === "custom" ? (defaults.customProviderId ?? "custom") : "official";
  const mcpConfig = await readOptionalJsonObject(path.join(options.homeDir, ".claude.json"));

  return {
    routes: [
      {
        id: "route:claude",
        agent: "claude",
        scope: "user",
        providerId,
        providerName: defaults.customProviderName ?? "Official Claude",
        mode: defaults.activeProvider === "custom" ? "custom" : "official",
        baseUrl: defaults.customBaseUrl ?? "",
        model: defaults.customModel ?? "",
        apiFormat: defaults.customApiFormat ?? "anthropic",
        apiKeyRef: `key:claude:${defaults.customApiKeyField ?? "ANTHROPIC_AUTH_TOKEN"}`,
        enabled: true,
        source: "imported",
        applyStatus: "clean",
        lastImportedAt: importedAt,
        lastAppliedAt: null,
      },
    ],
    mcpServers: parseClaudeMcpServers(mcpConfig),
    warnings: [],
  };
}

export function parseClaudeMcpServers(config: Record<string, unknown> | null): ConfigCenterMcpServerEntry[] {
  const servers = isPlainObject(config?.mcpServers) ? config.mcpServers : {};
  return Object.entries(servers).flatMap(([serverName, value]) => {
    if (!isPlainObject(value)) return [];
    const command = readString(value.command);
    if (!command) return [];
    return [
      {
        id: `mcp:${serverName}`,
        serverName,
        label: serverName,
        command,
        args: Array.isArray(value.args) ? value.args.filter((item): item is string => typeof item === "string") : [],
        transport: normalizeTransport(readString(value.transport)),
        supportedAgents: ["claude"],
        enabledByAgent: { claude: true },
        scope: "user",
        source: "imported",
        applyStatus: "clean",
        origin: "imported",
      },
    ];
  });
}

async function readOptionalJsonObject(filePath: string): Promise<Record<string, unknown> | null> {
  try {
    const text = await readFile(filePath, "utf8");
    const parsed = JSON.parse(text) as unknown;
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeTransport(value: string): "stdio" | "sse" | "streamable-http" {
  if (value === "sse" || value === "streamable-http") return value;
  return "stdio";
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}
