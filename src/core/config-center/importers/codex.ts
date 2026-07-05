import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadCodexProfileDefaults } from "../../codex-profile";
import type {
  ConfigCenterImportedAgentState,
  ConfigCenterMcpServerEntry,
} from "../types";

export async function importCodexUserConfig(options: {
  codexHome: string;
  importedAt?: number;
}): Promise<ConfigCenterImportedAgentState> {
  const importedAt = options.importedAt ?? Date.now();
  const configPath = path.join(options.codexHome, "config.toml");
  const text = await readOptionalFile(configPath);
  const defaults = await loadCodexProfileDefaults(options.codexHome);
  const providerId = defaults.activeProvider === "custom" ? (defaults.customProviderId ?? "custom") : "openai";

  return {
    routes: [
      {
        id: "route:codex",
        agent: "codex",
        scope: "user",
        providerId,
        providerName: defaults.customProviderName ?? "OpenAI",
        mode: defaults.activeProvider === "custom" ? "custom" : "official",
        baseUrl: defaults.customBaseUrl ?? "",
        model: defaults.customModel ?? "",
        apiFormat: defaults.customApiFormat ?? "openai_responses",
        apiKeyRef: `key:codex:${providerId}`,
        enabled: true,
        source: "imported",
        applyStatus: "clean",
        lastImportedAt: importedAt,
        lastAppliedAt: null,
      },
    ],
    mcpServers: parseCodexMcpServers(text),
    warnings: [],
  };
}

export function parseCodexMcpServers(text: string): ConfigCenterMcpServerEntry[] {
  return parseCodexMcpDefinitions(text).map((definition) => ({
    id: `mcp:${definition.serverName}`,
    serverName: definition.serverName,
    label: definition.serverName,
    command: definition.command,
    args: definition.args,
    transport: definition.transport,
    supportedAgents: ["codex"],
    enabledByAgent: { codex: true },
    scope: "user",
    source: "imported",
    applyStatus: "clean",
    origin: "imported",
  }));
}

export interface CodexMcpDefinition {
  serverName: string;
  command: string;
  args: string[];
  transport: "stdio" | "sse" | "streamable-http";
}

export function parseCodexMcpDefinitions(text: string): CodexMcpDefinition[] {
  const definitions: CodexMcpDefinition[] = [];
  for (const section of readTomlSections(text, /^\[mcp_servers\.([^\]]+)\]$/)) {
    const command = readTomlString(section.body, "command");
    if (!command) continue;
    definitions.push({
      serverName: section.name,
      command,
      args: readTomlStringArray(section.body, "args"),
      transport: normalizeTransport(readTomlString(section.body, "transport")),
    });
  }
  return definitions;
}

interface TomlSection {
  name: string;
  body: string;
}

function readTomlSections(text: string, pattern: RegExp): TomlSection[] {
  const sections: TomlSection[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index]?.trim().match(pattern);
    if (!match) continue;

    const bodyLines: string[] = [];
    for (let inner = index + 1; inner < lines.length; inner += 1) {
      if (/^\s*\[/.test(lines[inner] ?? "")) break;
      bodyLines.push(lines[inner] ?? "");
      index = inner;
    }
    sections.push({ name: match[1] ?? "", body: bodyLines.join("\n") });
  }
  return sections;
}

function readTomlString(text: string, key: string): string | null {
  const match = text.match(new RegExp(`^\\s*${escapeRegExp(key)}\\s*=\\s*(.+?)\\s*$`, "m"));
  const rawValue = match?.[1]?.trim();
  if (!rawValue) return null;
  const withoutComment = rawValue.startsWith('"') ? rawValue : rawValue.split("#")[0]?.trim() ?? "";
  if (!withoutComment) return null;
  try {
    return JSON.parse(withoutComment) as string;
  } catch {
    return withoutComment.replace(/^"|"$/g, "");
  }
}

function readTomlStringArray(text: string, key: string): string[] {
  const rawValue = readTomlLiteral(text, key);
  if (!rawValue) return [];
  try {
    const parsed = JSON.parse(rawValue);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function readTomlLiteral(text: string, key: string): string | null {
  return text.match(new RegExp(`^\\s*${escapeRegExp(key)}\\s*=\\s*(.+?)\\s*$`, "m"))?.[1]?.trim() ?? null;
}

function normalizeTransport(value: string | null): "stdio" | "sse" | "streamable-http" {
  if (value === "sse" || value === "streamable-http") return value;
  return "stdio";
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function readOptionalFile(filePath: string): Promise<string> {
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return "";
  }
}
