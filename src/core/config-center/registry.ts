import type { ConfigCenterDraftPatch, ConfigCenterRegistryState } from "./types";

export function createEmptyConfigCenterRegistry(): ConfigCenterRegistryState {
  return {
    version: 1,
    routes: {},
    skills: {},
    mcpServers: {},
    drafts: {
      routes: {},
      skills: {},
      mcpServers: {},
    },
    lastImportedFingerprints: {},
    lastAppliedFingerprints: {},
    updatedAt: 0,
  };
}

function mergeDraftBucket<T extends Record<string, object>>(
  current: T,
  patch: Record<string, Partial<T[string]>> | undefined,
): T {
  if (patch == null) {
    return current;
  }

  const next = { ...current };
  for (const [objectId, partial] of Object.entries(patch)) {
    next[objectId as keyof T] = mergeDraftEntry(current[objectId as keyof T], partial) as T[keyof T];
  }
  return next;
}

function mergeDraftEntry(current: unknown, patch: unknown): unknown {
  if (patch === undefined) {
    return current;
  }
  if (isPlainObject(current) && isPlainObject(patch)) {
    const next: Record<string, unknown> = { ...current };
    for (const [key, value] of Object.entries(patch)) {
      next[key] = mergeDraftEntry(current[key], value);
    }
    return next;
  }
  return patch;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function applyRegistryDraft(
  registry: ConfigCenterRegistryState,
  patch: ConfigCenterDraftPatch,
): ConfigCenterRegistryState {
  return {
    ...registry,
    drafts: {
      routes: mergeDraftBucket(registry.drafts.routes, patch.routes),
      skills: mergeDraftBucket(registry.drafts.skills, patch.skills),
      mcpServers: mergeDraftBucket(registry.drafts.mcpServers, patch.mcpServers),
    },
    updatedAt: Date.now(),
  };
}
