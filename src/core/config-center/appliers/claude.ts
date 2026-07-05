import { readFile, writeFile } from "node:fs/promises";
import type { ConfigCenterApiRouteEntry, ConfigCenterMcpServerEntry } from "../types";

export async function applyClaudeConfigCenterState(args: {
  settingsPath: string;
  mcpPath: string;
  routes: ConfigCenterApiRouteEntry[];
  mcpServers: ConfigCenterMcpServerEntry[];
}): Promise<void> {
  const settings = await readOptionalJsonObject(args.settingsPath);
  const route = args.routes.find((entry) => entry.agent === "claude") ?? null;
  const nextSettings = route == null ? settings : applyClaudeRoute(settings, route);
  await writeFile(args.settingsPath, `${JSON.stringify(nextSettings, null, 2)}\n`, "utf8");

  const mcpConfig = await readOptionalJsonObject(args.mcpPath);
  const nextMcp = applyClaudeMcp(mcpConfig, args.mcpServers.filter((server) => server.supportedAgents.includes("claude")));
  await writeFile(args.mcpPath, `${JSON.stringify(nextMcp, null, 2)}\n`, "utf8");
}

function applyClaudeRoute(settings: Record<string, unknown>, route: ConfigCenterApiRouteEntry): Record<string, unknown> {
  const next = { ...settings };
  const env = isPlainObject(next.env) ? { ...next.env } : {};
  env.ANTHROPIC_BASE_URL = route.baseUrl;
  env.ANTHROPIC_MODEL = route.model;
  next.env = env;
  return next;
}

function applyClaudeMcp(config: Record<string, unknown>, servers: ConfigCenterMcpServerEntry[]): Record<string, unknown> {
  const next = { ...config };
  const mcpServers = Object.fromEntries(
    servers
      .filter((server) => server.enabledByAgent.claude !== false)
      .map((server) => [
        server.serverName,
        {
          command: server.command,
          args: server.args,
        },
      ]),
  );
  if (Object.keys(mcpServers).length > 0) next.mcpServers = mcpServers;
  else delete next.mcpServers;
  return next;
}

async function readOptionalJsonObject(filePath: string): Promise<Record<string, unknown>> {
  try {
    const text = await readFile(filePath, "utf8");
    const parsed = JSON.parse(text) as unknown;
    return isPlainObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}
