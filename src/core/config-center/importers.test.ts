import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { InstalledSkillsSnapshot } from "../skill-manager";
import {
  importClaudeUserConfig,
  importCodexUserConfig,
  importSkillsForConfigCenter,
} from "./index";

describe("config center importers", () => {
  it("imports a Codex route and MCP server from config.toml", async () => {
    const codexHome = await mkdtemp(path.join(tmpdir(), "config-center-codex-"));
    try {
      await writeFile(
        path.join(codexHome, "config.toml"),
        [
          'model_provider = "deepseek"',
          'model = "deepseek-chat"',
          "",
          "[model_providers.deepseek]",
          'name = "DeepSeek"',
          'base_url = "https://api.deepseek.com/v1"',
          'wire_api = "responses"',
          "",
          "[mcp_servers.echo]",
          'command = "echo"',
          'args = ["hello"]',
          "",
        ].join("\n"),
      );

      const imported = await importCodexUserConfig({ codexHome, importedAt: 111 });
      expect(imported.warnings).toEqual([]);
      expect(imported.routes[0]).toMatchObject({
        id: "route:codex",
        agent: "codex",
        scope: "user",
        providerId: "deepseek",
        providerName: "DeepSeek",
        mode: "custom",
        baseUrl: "https://api.deepseek.com/v1",
        model: "deepseek-chat",
        apiFormat: "openai_responses",
        apiKeyRef: "key:codex:deepseek",
        enabled: true,
        source: "imported",
        applyStatus: "clean",
        lastImportedAt: 111,
        lastAppliedAt: null,
      });
      expect(imported.mcpServers[0]).toMatchObject({
        id: "mcp:echo",
        serverName: "echo",
        label: "echo",
        command: "echo",
        args: ["hello"],
        transport: "stdio",
        supportedAgents: ["codex"],
        enabledByAgent: { codex: true },
        scope: "user",
        source: "imported",
        applyStatus: "clean",
        origin: "imported",
      });
    } finally {
      await rm(codexHome, { recursive: true, force: true });
    }
  });

  it("imports a Claude route and MCP server from settings files", async () => {
    const homeDir = await mkdtemp(path.join(tmpdir(), "config-center-claude-"));
    const claudeHome = path.join(homeDir, ".claude");
    try {
      await mkdir(claudeHome, { recursive: true });
      await writeFile(
        path.join(claudeHome, "settings.json"),
        JSON.stringify(
          {
            env: {
              ANTHROPIC_BASE_URL: "https://api.deepseek.com/anthropic",
              ANTHROPIC_AUTH_TOKEN: "secret",
              ANTHROPIC_MODEL: "deepseek-v4-pro",
            },
          },
          null,
          2,
        ),
      );
      await writeFile(
        path.join(homeDir, ".claude.json"),
        JSON.stringify(
          {
            mcpServers: {
              github: {
                command: "npx",
                args: ["@modelcontextprotocol/server-github"],
              },
            },
          },
          null,
          2,
        ),
      );

      const imported = await importClaudeUserConfig({ claudeHome, homeDir, importedAt: 222 });
      expect(imported.warnings).toEqual([]);
      expect(imported.routes[0]).toMatchObject({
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
        source: "imported",
        applyStatus: "clean",
        lastImportedAt: 222,
        lastAppliedAt: null,
      });
      expect(imported.mcpServers[0]).toMatchObject({
        id: "mcp:github",
        serverName: "github",
        label: "github",
        command: "npx",
        args: ["@modelcontextprotocol/server-github"],
        transport: "stdio",
        supportedAgents: ["claude"],
        enabledByAgent: { claude: true },
        scope: "user",
        source: "imported",
        applyStatus: "clean",
        origin: "imported",
      });
    } finally {
      await rm(homeDir, { recursive: true, force: true });
    }
  });

  it("normalizes user-level skills and filters project/system entries into overrides", () => {
    const snapshot: InstalledSkillsSnapshot = {
      skills: [
        {
          id: "codex-user:/home/.codex/skills/repo/SKILL.md",
          name: "repo-guide",
          description: "Repo guide",
          agent: "codex",
          source: "codex-user",
          path: "/home/.codex/skills/repo/SKILL.md",
          directoryPath: "/home/.codex/skills/repo",
          rootPath: "/home/.codex/skills",
          markdown: "# Repo",
          mtimeMs: 1,
          usageCount: 5,
          lastUsedAt: 99,
        },
        {
          id: "claude-plugin:/home/.claude/plugins/market/skills/pack/SKILL.md",
          name: "plugin-pack",
          description: "Plugin skill",
          agent: "claude",
          source: "claude-plugin",
          path: "/home/.claude/plugins/market/skills/pack/SKILL.md",
          directoryPath: "/home/.claude/plugins/market/skills/pack",
          rootPath: "/home/.claude/plugins/market/skills",
          markdown: "# Plugin",
          mtimeMs: 2,
        },
        {
          id: "codex-project:/repo/.codex/skills/repo-guide/SKILL.md",
          name: "repo-guide",
          description: "Project override",
          agent: "codex",
          source: "codex-project",
          path: "/repo/.codex/skills/repo-guide/SKILL.md",
          directoryPath: "/repo/.codex/skills/repo-guide",
          rootPath: "/repo/.codex/skills",
          markdown: "# Override",
          mtimeMs: 3,
        },
        {
          id: "codex-system:/home/.codex/skills/.system/core/SKILL.md",
          name: "core",
          description: "System skill",
          agent: "codex",
          source: "codex-system",
          path: "/home/.codex/skills/.system/core/SKILL.md",
          directoryPath: "/home/.codex/skills/.system/core",
          rootPath: "/home/.codex/skills/.system",
          markdown: "# Core",
          mtimeMs: 4,
        },
      ],
      roots: [],
      scannedAt: 123,
    };

    const imported = importSkillsForConfigCenter(snapshot);
    expect(imported.skills).toMatchObject([
      {
        id: "skill:codex:/home/.codex/skills/repo/SKILL.md",
        name: "repo-guide",
        agent: "codex",
        scope: "user",
        sourceKind: "user",
        usageCount: 5,
        lastUsedAt: 99,
        applyStatus: "clean",
      },
      {
        id: "skill:claude:/home/.claude/plugins/market/skills/pack/SKILL.md",
        name: "plugin-pack",
        agent: "claude",
        scope: "user",
        sourceKind: "plugin",
        usageCount: 0,
        lastUsedAt: null,
        applyStatus: "clean",
      },
    ]);
    expect(imported.overrides).toEqual([
      expect.objectContaining({
        agent: "codex",
        objectType: "skill",
        objectKey: "repo-guide",
        overrideKind: "same-name",
        projectPath: "/repo",
      }),
    ]);
  });
});
