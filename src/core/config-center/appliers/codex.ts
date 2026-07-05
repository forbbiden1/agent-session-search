import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { ConfigCenterApiRouteEntry, ConfigCenterMcpServerEntry } from "../types";

export async function applyCodexConfigCenterState(args: {
  codexHome: string;
  routes: ConfigCenterApiRouteEntry[];
  mcpServers: ConfigCenterMcpServerEntry[];
}): Promise<void> {
  const configPath = path.join(args.codexHome, "config.toml");
  const current = await readOptionalFile(configPath);
  const nextWithRoute = applyCodexRoute(current, args.routes.find((route) => route.agent === "codex") ?? null);
  const next = replaceCodexMcpServers(nextWithRoute, args.mcpServers.filter((server) => server.supportedAgents.includes("codex")));
  await writeFile(configPath, ensureTrailingNewline(next), "utf8");
}

function applyCodexRoute(text: string, route: ConfigCenterApiRouteEntry | null): string {
  if (route == null) return text;
  let next = text;
  next = replaceOrInsertTopLevelString(next, "model_provider", route.providerId);
  if (route.model) next = replaceOrInsertTopLevelString(next, "model", route.model);
  if (route.mode === "custom") {
    next = replaceOrInsertSectionString(next, `[model_providers.${route.providerId}]`, "name", route.providerName);
    if (route.baseUrl) next = replaceOrInsertSectionString(next, `[model_providers.${route.providerId}]`, "base_url", route.baseUrl);
    next = replaceOrInsertSectionString(
      next,
      `[model_providers.${route.providerId}]`,
      "wire_api",
      route.apiFormat === "openai_chat" ? "chat" : "responses",
    );
  }
  return next;
}

function replaceCodexMcpServers(text: string, servers: ConfigCenterMcpServerEntry[]): string {
  const stripped = removeTomlSections(text, /^\[mcp_servers\.[^\]]+\]$/);
  const blocks = servers
    .filter((server) => server.enabledByAgent.codex !== false)
    .map((server) =>
      [`[mcp_servers.${server.serverName}]`, `command = ${JSON.stringify(server.command)}`, `args = ${JSON.stringify(server.args)}`, ""].join("\n"),
    )
    .join("\n");
  const base = stripped.trimEnd();
  if (!blocks) return base;
  return base ? `${base}\n\n${blocks}` : blocks;
}

function removeTomlSections(text: string, pattern: RegExp): string {
  const lines = text.split(/\r?\n/);
  const next: string[] = [];
  let skipping = false;
  for (const line of lines) {
    if (pattern.test(line.trim())) {
      skipping = true;
      continue;
    }
    if (skipping) {
      if (/^\s*\[/.test(line)) {
        skipping = false;
      } else {
        continue;
      }
    }
    next.push(line);
  }
  return next.join("\n");
}

function replaceOrInsertTopLevelString(text: string, key: string, value: string): string {
  const line = `${key} = ${JSON.stringify(value)}`;
  const pattern = new RegExp(`^${escapeRegExp(key)}\\s*=.*$`, "m");
  if (pattern.test(text)) return text.replace(pattern, line);
  return text.trim() ? `${line}\n${text}` : `${line}\n`;
}

function replaceOrInsertSectionString(text: string, sectionHeader: string, key: string, value: string): string {
  const lines = text.split(/\r?\n/);
  let sectionStart = lines.findIndex((line) => line.trim() === sectionHeader);
  if (sectionStart < 0) {
    lines.push("", sectionHeader);
    sectionStart = lines.length - 1;
  }

  let sectionEnd = lines.length;
  for (let index = sectionStart + 1; index < lines.length; index += 1) {
    if (/^\s*\[/.test(lines[index] ?? "")) {
      sectionEnd = index;
      break;
    }
  }

  const line = `${key} = ${JSON.stringify(value)}`;
  const pattern = new RegExp(`^\\s*${escapeRegExp(key)}\\s*=`);
  for (let index = sectionStart + 1; index < sectionEnd; index += 1) {
    if (pattern.test(lines[index] ?? "")) {
      lines[index] = line;
      return lines.join("\n");
    }
  }

  lines.splice(sectionStart + 1, 0, line);
  return lines.join("\n");
}

function ensureTrailingNewline(text: string): string {
  return text.endsWith("\n") ? text : `${text}\n`;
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
