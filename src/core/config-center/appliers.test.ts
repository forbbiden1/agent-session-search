import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyClaudeConfigCenterState,
  applyCodexConfigCenterState,
} from "./index";

describe("config center appliers", () => {
  it("writes Codex MCP blocks without removing unrelated route content", async () => {
    const codexHome = await mkdtemp(path.join(tmpdir(), "config-center-apply-codex-"));
    try {
      await writeFile(path.join(codexHome, "config.toml"), 'model_provider = "openai"\n');
      await applyCodexConfigCenterState({
        codexHome,
        routes: [],
        mcpServers: [
          {
            id: "mcp:echo",
            serverName: "echo",
            label: "echo",
            command: "echo",
            args: ["hello"],
            transport: "stdio",
            supportedAgents: ["codex"],
            enabledByAgent: { codex: true },
            scope: "user",
            source: "registry",
            applyStatus: "clean",
            origin: "registry",
          },
        ],
      });

      const text = await readFile(path.join(codexHome, "config.toml"), "utf8");
      expect(text).toContain('model_provider = "openai"');
      expect(text).toContain("[mcp_servers.echo]");
      expect(text).toContain('command = "echo"');
    } finally {
      await rm(codexHome, { recursive: true, force: true });
    }
  });

  it("writes Claude route env and MCP blocks to their respective files", async () => {
    const homeDir = await mkdtemp(path.join(tmpdir(), "config-center-apply-claude-"));
    try {
      const settingsPath = path.join(homeDir, "settings.json");
      const mcpPath = path.join(homeDir, ".claude.json");
      await writeFile(settingsPath, "{}\n");
      await writeFile(mcpPath, "{}\n");

      await applyClaudeConfigCenterState({
        settingsPath,
        mcpPath,
        routes: [
          {
            id: "route:claude",
            agent: "claude",
            scope: "user",
            providerId: "deepseek",
            providerName: "deepseek",
            mode: "custom",
            baseUrl: "https://api.deepseek.com/anthropic",
            model: "deepseek-v4-pro",
            apiFormat: "anthropic",
            apiKeyRef: "key:claude:ANTHROPIC_AUTH_TOKEN",
            enabled: true,
            source: "registry",
            applyStatus: "clean",
            lastImportedAt: null,
            lastAppliedAt: null,
          },
        ],
        mcpServers: [
          {
            id: "mcp:github",
            serverName: "github",
            label: "github",
            command: "npx",
            args: ["@modelcontextprotocol/server-github"],
            transport: "stdio",
            supportedAgents: ["claude"],
            enabledByAgent: { claude: true },
            scope: "user",
            source: "registry",
            applyStatus: "clean",
            origin: "registry",
          },
        ],
      });

      const settings = JSON.parse(await readFile(settingsPath, "utf8")) as {
        env?: Record<string, string>;
      };
      const mcp = JSON.parse(await readFile(mcpPath, "utf8")) as {
        mcpServers?: Record<string, { command: string; args: string[] }>;
      };

      expect(settings.env?.ANTHROPIC_BASE_URL).toBe("https://api.deepseek.com/anthropic");
      expect(settings.env?.ANTHROPIC_MODEL).toBe("deepseek-v4-pro");
      expect(mcp.mcpServers?.github).toEqual({
        command: "npx",
        args: ["@modelcontextprotocol/server-github"],
      });
    } finally {
      await rm(homeDir, { recursive: true, force: true });
    }
  });
});
