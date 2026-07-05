import type { InstalledSkill, InstalledSkillsSnapshot, SkillRootStatus } from "../skill-manager";
import type { ConfigCenterImportedSkillsState, ConfigCenterSkillEntry, ConfigCenterSkillSourceKind } from "./types";
import { buildSkillOverrideHints } from "./overrides";

export function importSkillsForConfigCenter(snapshot: InstalledSkillsSnapshot): ConfigCenterImportedSkillsState {
  return {
    skills: snapshot.skills.flatMap((skill) => {
      const sourceKind = sourceKindForSkill(skill);
      if (sourceKind == null) return [];
      return [normalizeSkill(skill, sourceKind)];
    }),
    overrides: buildSkillOverrideHints(snapshot.roots, snapshot.skills),
  };
}

function normalizeSkill(skill: InstalledSkill, sourceKind: ConfigCenterSkillSourceKind): ConfigCenterSkillEntry {
  return {
    id: `skill:${skill.agent}:${skill.path}`,
    agent: skill.agent,
    scope: "user",
    name: skill.name,
    description: skill.description,
    sourceKind,
    directoryPath: skill.directoryPath,
    rootPath: skill.rootPath,
    usageCount: skill.usageCount ?? 0,
    lastUsedAt: skill.lastUsedAt ?? null,
    applyStatus: "clean",
  };
}

function sourceKindForSkill(skill: InstalledSkill): ConfigCenterSkillSourceKind | null {
  if (skill.source === "codex-user" || skill.source === "claude-user") return "user";
  if (skill.source === "codex-shared") return "shared";
  if (skill.source === "claude-plugin") return "plugin";
  return null;
}

export function projectPathFromSkillRoot(root: Pick<SkillRootStatus, "path">): string {
  return stripKnownSuffix(root.path, ["/.codex/skills", "\\.codex\\skills", "/.claude/skills", "\\.claude\\skills"]);
}

function stripKnownSuffix(value: string, suffixes: string[]): string {
  for (const suffix of suffixes) {
    if (value.endsWith(suffix)) return value.slice(0, -suffix.length) || value;
  }
  return value;
}
