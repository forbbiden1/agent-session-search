import { readFile } from "node:fs/promises";
import path from "node:path";
import type { InstalledSkill, SkillRootStatus } from "../skill-manager";
import { parseClaudeMcpServers } from "./importers/claude";
import { parseCodexMcpServers } from "./importers/codex";
import { projectPathFromSkillRoot } from "./skills";
import type { ConfigCenterMcpServerEntry, ConfigCenterProjectOverrideEntry } from "./types";

export function buildSkillOverrideHints(
  _roots: SkillRootStatus[],
  skills: InstalledSkill[],
): ConfigCenterProjectOverrideEntry[] {
  const userSkillNames = new Set(
    skills
      .filter((skill) => skill.source === "codex-user" || skill.source === "claude-user" || skill.source === "codex-shared" || skill.source === "claude-plugin")
      .map((skill) => `${skill.agent}:${skill.name}`),
  );

  return skills
    .filter((skill) => skill.source === "codex-project" || skill.source === "claude-project")
    .map((skill) => {
      const projectPath = projectPathFromSkillRoot({ path: skill.rootPath });
      const hasUserMatch = userSkillNames.has(`${skill.agent}:${skill.name}`);
      return {
        id: `override:skill:${skill.agent}:${projectPath}:${skill.name}`,
        scope: "project",
        projectPath,
        agent: skill.agent,
        objectType: "skill",
        objectKey: skill.name,
        overrideKind: hasUserMatch ? "same-name" : "higher-priority",
        summary: `Project skill ${skill.name} in ${projectPath} can override user-level resolution.`,
      };
    });
}

export async function detectProjectMcpOverrideHints(args: {
  projectDirs: string[];
  userMcpServers: ConfigCenterMcpServerEntry[];
}): Promise<ConfigCenterProjectOverrideEntry[]> {
  const overrides: ConfigCenterProjectOverrideEntry[] = [];

  for (const projectDir of args.projectDirs) {
    const codexText = await readOptionalFile(path.join(projectDir, ".codex", "config.toml"));
    overrides.push(...buildMcpOverridesForProject(projectDir, "codex", parseCodexMcpServers(codexText), args.userMcpServers));

    const claudeConfig = await readOptionalJsonObject(path.join(projectDir, ".claude.json"));
    overrides.push(...buildMcpOverridesForProject(projectDir, "claude", parseClaudeMcpServers(claudeConfig), args.userMcpServers));
  }

  return overrides;
}

function buildMcpOverridesForProject(
  projectPath: string,
  agent: "codex" | "claude",
  projectServers: ConfigCenterMcpServerEntry[],
  userMcpServers: ConfigCenterMcpServerEntry[],
): ConfigCenterProjectOverrideEntry[] {
  return projectServers.map((server) => {
    const userMatch = userMcpServers.find((candidate) => candidate.serverName === server.serverName && candidate.supportedAgents.includes(agent));
    const overrideKind =
      userMatch == null ? "higher-priority" : bindingsMatch(userMatch, server) ? "same-binding" : "same-name";

    return {
      id: `override:mcp:${agent}:${projectPath}:${server.serverName}`,
      scope: "project",
      projectPath,
      agent,
      objectType: "mcp",
      objectKey: server.serverName,
      overrideKind,
      summary: `Project MCP server ${server.serverName} in ${projectPath} can override user-level resolution.`,
    };
  });
}

function bindingsMatch(left: ConfigCenterMcpServerEntry, right: ConfigCenterMcpServerEntry): boolean {
  return left.command === right.command && JSON.stringify(left.args) === JSON.stringify(right.args);
}

async function readOptionalFile(filePath: string): Promise<string> {
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return "";
  }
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Object.prototype.toString.call(value) === "[object Object]";
}
