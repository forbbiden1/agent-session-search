import { createHash } from "node:crypto";
import type {
  ConfigCenterDriftEntry,
  ConfigCenterImportedState,
  ConfigCenterRegistryState,
} from "./types";

export function fingerprintConfigCenterObject(value: unknown): string {
  return createHash("sha1").update(stableSerialize(value)).digest("hex");
}

export function detectConfigCenterDrift(args: {
  imported: ConfigCenterImportedState;
  registry: ConfigCenterRegistryState;
  detectedAt?: number;
}): ConfigCenterDriftEntry[] {
  const detectedAt = args.detectedAt ?? Date.now();
  return flattenImportedObjects(args.imported).flatMap((object) => {
    const appliedFingerprint = args.registry.lastAppliedFingerprints[object.id];
    if (!appliedFingerprint) return [];
    const importedFingerprint = fingerprintConfigCenterObject(object.value);
    if (appliedFingerprint === importedFingerprint) return [];
    return [
      {
        objectType: object.objectType,
        objectId: object.id,
        agent: object.agent,
        filePath: object.filePath,
        driftKind: "external-edit",
        detectedAt,
        canForceApply: true,
      },
    ];
  });
}

interface ImportedTrackedObject {
  id: string;
  objectType: "api-route" | "skill" | "mcp";
  agent: "codex" | "claude";
  filePath: string | null;
  value: unknown;
}

function flattenImportedObjects(imported: ConfigCenterImportedState): ImportedTrackedObject[] {
  return [
    ...imported.routes.map((route) => ({
      id: route.id,
      objectType: "api-route" as const,
      agent: route.agent,
      filePath: route.agent === "codex" ? "~/.codex/config.toml" : "~/.claude/settings.json",
      value: route,
    })),
    ...imported.skills.map((skill) => ({
      id: skill.id,
      objectType: "skill" as const,
      agent: skill.agent,
      filePath: skill.directoryPath,
      value: skill,
    })),
    ...imported.mcpServers.map((server) => ({
      id: server.id,
      objectType: "mcp" as const,
      agent: server.supportedAgents[0] ?? "codex",
      filePath: server.supportedAgents.includes("claude") && !server.supportedAgents.includes("codex") ? "~/.claude.json" : "~/.codex/config.toml",
      value: server,
    })),
  ];
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(",")}]`;
  }
  if (value != null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableSerialize(item)}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}
