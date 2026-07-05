import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { InstalledSkill, SkillRootStatus } from "../skill-manager";
import type { ConfigCenterMcpServerEntry } from "./types";
import {
  buildSkillOverrideHints,
  detectProjectMcpOverrideHints,
} from "./index";

describe("config center overrides", () => {
  it("creates project skill override hints from project skill roots", () => {
    const roots: SkillRootStatus[] = [
      {
        agent: "codex",
        source: "codex-project",
        path: "/repo/.codex/skills",
        exists: true,
        skillCount: 1,
      },
    ];
    const skills: InstalledSkill[] = [
      {
        id: "codex-user:/home/.codex/skills/repo-guide/SKILL.md",
        name: "repo-guide",
        description: "User skill",
        agent: "codex",
        source: "codex-user",
        path: "/home/.codex/skills/repo-guide/SKILL.md",
        directoryPath: "/home/.codex/skills/repo-guide",
        rootPath: "/home/.codex/skills",
        markdown: "# User",
        mtimeMs: 1,
      },
      {
        id: "codex-project:/repo/.codex/skills/repo-guide/SKILL.md",
        name: "repo-guide",
        description: "Project skill",
        agent: "codex",
        source: "codex-project",
        path: "/repo/.codex/skills/repo-guide/SKILL.md",
        directoryPath: "/repo/.codex/skills/repo-guide",
        rootPath: "/repo/.codex/skills",
        markdown: "# Project",
        mtimeMs: 2,
      },
    ];

    expect(buildSkillOverrideHints(roots, skills)).toEqual([
      expect.objectContaining({
        agent: "codex",
        objectType: "skill",
        objectKey: "repo-guide",
        overrideKind: "same-name",
        projectPath: "/repo",
      }),
    ]);
  });

  it("detects project MCP overrides from Codex and Claude project files", async () => {
    const projectDir = await mkdtemp(path.join(tmpdir(), "config-center-project-"));
    try {
      await mkdir(path.join(projectDir, ".codex"), { recursive: true });
      await writeFile(
        path.join(projectDir, ".codex", "config.toml"),
        [
          "[mcp_servers.echo]",
          'command = "echo"',
          'args = ["hello"]',
          "",
        ].join("\n"),
      );
      await writeFile(
        path.join(projectDir, ".claude.json"),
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

      const userMcpServers: ConfigCenterMcpServerEntry[] = [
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
          source: "imported",
          applyStatus: "clean",
          origin: "imported",
        },
      ];

      const overrides = await detectProjectMcpOverrideHints({
        projectDirs: [projectDir],
        userMcpServers,
      });

      expect(overrides).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            agent: "codex",
            objectType: "mcp",
            objectKey: "echo",
            overrideKind: "same-binding",
            projectPath: projectDir,
          }),
          expect.objectContaining({
            agent: "claude",
            objectType: "mcp",
            objectKey: "github",
            overrideKind: "higher-priority",
            projectPath: projectDir,
          }),
        ]),
      );
    } finally {
      await rm(projectDir, { recursive: true, force: true });
    }
  });
});
