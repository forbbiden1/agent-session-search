import type {
  ConfigCenterApiRouteDraft,
  ConfigCenterApiRouteEntry,
  ConfigCenterClaudeApiRouteEntry,
  ConfigCenterCodexApiRouteEntry,
  ConfigCenterDraftPatch,
  ConfigCenterDriftEntry,
  ConfigCenterImportedState,
  ConfigCenterMcpServerDraft,
  ConfigCenterMcpServerEntry,
  ConfigCenterRegistryState,
  ConfigCenterResolvedSnapshot,
  ConfigCenterSkillDraft,
  ConfigCenterSkillEntry,
} from "./types";
import { fingerprintConfigCenterObject } from "./drift";

export function resolveConfigCenterSnapshot(args: {
  imported: ConfigCenterImportedState;
  registry: ConfigCenterRegistryState;
  drift?: ConfigCenterDriftEntry[];
}): ConfigCenterResolvedSnapshot {
  const drift = args.drift ?? [];
  const driftedIds = new Set(drift.map((entry) => entry.objectId));

  return {
    routes: args.imported.routes.map((route) => resolveRoute(route, args.registry.drafts.routes[route.id], driftedIds.has(route.id))),
    skills: args.imported.skills.map((skill) => resolveSkill(skill, args.registry.drafts.skills[skill.id], driftedIds.has(skill.id))),
    mcpServers: args.imported.mcpServers.map((server) => resolveMcp(server, args.registry.drafts.mcpServers[server.id], driftedIds.has(server.id))),
    overrides: args.imported.overrides,
    warnings: args.imported.warnings,
    drift,
  };
}

function resolveRoute(
  imported: ConfigCenterApiRouteEntry,
  draft: ConfigCenterApiRouteDraft | undefined,
  drifted: boolean,
): ConfigCenterApiRouteEntry {
  const merged = draft == null ? imported : materializeRoute(imported, draft);
  return {
    ...merged,
    applyStatus: resolveApplyStatus(imported, merged, drifted),
  };
}

function resolveSkill(
  imported: ConfigCenterSkillEntry,
  draft: ConfigCenterSkillDraft | undefined,
  drifted: boolean,
): ConfigCenterSkillEntry {
  const merged = draft == null ? imported : { ...imported, ...draft };
  return {
    ...merged,
    applyStatus: resolveApplyStatus(imported, merged, drifted),
  };
}

function resolveMcp(
  imported: ConfigCenterMcpServerEntry,
  draft: ConfigCenterMcpServerDraft | undefined,
  drifted: boolean,
): ConfigCenterMcpServerEntry {
  const merged = draft == null ? imported : materializeMcp(imported, draft);
  return {
    ...merged,
    applyStatus: resolveApplyStatus(imported, merged, drifted),
  };
}

function resolveApplyStatus(imported: unknown, merged: unknown, drifted: boolean): "clean" | "modified" | "drifted" {
  if (drifted) return "drifted";
  return fingerprintConfigCenterObject(imported) === fingerprintConfigCenterObject(merged) ? "clean" : "modified";
}

function materializeRoute(
  imported: ConfigCenterApiRouteEntry,
  draft: ConfigCenterApiRouteDraft,
): ConfigCenterApiRouteEntry {
  if (draft.agent === "codex") {
    return {
      ...(imported as ConfigCenterCodexApiRouteEntry),
      ...draft,
      agent: "codex",
      apiFormat: draft.apiFormat ?? (imported.agent === "codex" ? imported.apiFormat : "openai_responses"),
    };
  }
  if (draft.agent === "claude") {
    return {
      ...(imported as ConfigCenterClaudeApiRouteEntry),
      ...draft,
      agent: "claude",
      apiFormat: draft.apiFormat ?? (imported.agent === "claude" ? imported.apiFormat : "anthropic"),
    };
  }
  return {
    ...imported,
    ...draft,
  };
}

function materializeMcp(
  imported: ConfigCenterMcpServerEntry,
  draft: ConfigCenterMcpServerDraft,
): ConfigCenterMcpServerEntry {
  const next: ConfigCenterMcpServerEntry = {
    ...imported,
    ...draft,
    enabledByAgent: {
      ...imported.enabledByAgent,
      ...draft.enabledByAgent,
    },
  } as ConfigCenterMcpServerEntry;

  if ("origin" in draft && draft.origin === "template") {
    next.origin = "template";
    next.templateId = draft.templateId;
    if (draft.runtimeBinding !== undefined) next.runtimeBinding = draft.runtimeBinding;
  }

  return next;
}
