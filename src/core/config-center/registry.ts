import type {
  ConfigCenterApiRouteDraft,
  ConfigCenterApiRouteDraftWithoutAgent,
  ConfigCenterClaudeApiRouteDraft,
  ConfigCenterDraftPatch,
  ConfigCenterCodexApiRouteDraft,
  ConfigCenterMcpServerDraft,
  ConfigCenterMcpTemplateRuntimeBindingDraft,
  ConfigCenterRegistryState,
  ConfigCenterSkillDraft,
  ConfigCenterTemplateBackedMcpServerDraft,
} from "./types";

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

function mergeRouteDraftEntry(
  current: ConfigCenterApiRouteDraft | undefined,
  patch: ConfigCenterApiRouteDraft,
): ConfigCenterApiRouteDraft {
  if (current == null) {
    return patch;
  }
  if (patch.agent !== undefined && current.agent !== undefined && patch.agent !== current.agent) {
    return patch;
  }
  if (patch.agent !== undefined && current.agent === undefined) {
    return patch;
  }
  if (current.agent === "codex") {
    return mergeCodexRouteDraftEntry(
      current,
      patch as ConfigCenterApiRouteDraftWithoutAgent | ConfigCenterCodexApiRouteDraft,
    );
  }
  if (current.agent === "claude") {
    return mergeClaudeRouteDraftEntry(
      current,
      patch as ConfigCenterApiRouteDraftWithoutAgent | ConfigCenterClaudeApiRouteDraft,
    );
  }
  if (patch.agent === "codex" || patch.agent === "claude") {
    return patch;
  }
  return {
    ...current,
    ...patch,
  };
}

function mergeCodexRouteDraftEntry(
  current: ConfigCenterCodexApiRouteDraft,
  patch: ConfigCenterApiRouteDraftWithoutAgent | ConfigCenterCodexApiRouteDraft,
): ConfigCenterCodexApiRouteDraft {
  const { apiFormat: patchApiFormat, ...patchWithoutApiFormat } = patch;
  const next: ConfigCenterCodexApiRouteDraft = {
    ...current,
    ...patchWithoutApiFormat,
    agent: "codex",
    apiFormat:
      patch.agent === "codex" && patchApiFormat !== undefined ? patchApiFormat : current.apiFormat,
  };
  return next;
}

function mergeClaudeRouteDraftEntry(
  current: ConfigCenterClaudeApiRouteDraft,
  patch: ConfigCenterApiRouteDraftWithoutAgent | ConfigCenterClaudeApiRouteDraft,
): ConfigCenterClaudeApiRouteDraft {
  const { apiFormat: patchApiFormat, ...patchWithoutApiFormat } = patch;
  const next: ConfigCenterClaudeApiRouteDraft = {
    ...current,
    ...patchWithoutApiFormat,
    agent: "claude",
    apiFormat:
      patch.agent === "claude" && patchApiFormat !== undefined ? patchApiFormat : current.apiFormat,
  };
  return next;
}

function mergeSkillDraftEntry(
  current: ConfigCenterSkillDraft | undefined,
  patch: ConfigCenterSkillDraft,
): ConfigCenterSkillDraft {
  if (current == null) {
    return patch;
  }
  return {
    ...current,
    ...patch,
  };
}

function mergeRuntimeBindingDraft(
  current: ConfigCenterMcpTemplateRuntimeBindingDraft | undefined,
  patch: ConfigCenterMcpTemplateRuntimeBindingDraft,
): ConfigCenterMcpTemplateRuntimeBindingDraft {
  if (current == null) {
    return patch;
  }
  if (patch.kind !== current.kind) {
    return patch;
  }
  return {
    ...current,
    ...patch,
  };
}

function mergeMcpDraftEntry(
  current: ConfigCenterMcpServerDraft | undefined,
  patch: ConfigCenterMcpServerDraft,
): ConfigCenterMcpServerDraft {
  if (current == null) {
    return patch;
  }
  if (
    "origin" in patch &&
    patch.origin !== undefined &&
    "origin" in current &&
    current.origin !== undefined &&
    patch.origin !== current.origin
  ) {
    return patch;
  }
  if ("origin" in patch && patch.origin !== undefined && !("origin" in current)) {
    return patch;
  }

  if ("origin" in current && current.origin === "template") {
    return mergeTemplateMcpDraftEntry(current, patch);
  }

  if (current.enabledByAgent !== undefined || patch.enabledByAgent !== undefined) {
    return {
      ...current,
      ...patch,
      enabledByAgent: {
        ...current.enabledByAgent,
        ...patch.enabledByAgent,
      },
    };
  }

  return {
    ...current,
    ...patch,
  };
}

function mergeTemplateMcpDraftEntry(
  current: ConfigCenterTemplateBackedMcpServerDraft,
  patch: ConfigCenterMcpServerDraft,
): ConfigCenterTemplateBackedMcpServerDraft {
  const next: ConfigCenterTemplateBackedMcpServerDraft = {
    ...current,
    ...patch,
    origin: "template",
  };

  if (current.enabledByAgent !== undefined || patch.enabledByAgent !== undefined) {
    next.enabledByAgent = {
      ...current.enabledByAgent,
      ...patch.enabledByAgent,
    };
  }

  if ("origin" in patch && patch.origin === "template" && patch.runtimeBinding !== undefined) {
    next.runtimeBinding =
      current.runtimeBinding === undefined
        ? patch.runtimeBinding
        : mergeRuntimeBindingDraft(current.runtimeBinding, patch.runtimeBinding);
  }

  return next;
}

function mergeDraftBucket<T>(
  current: Record<string, T>,
  patch: Record<string, T> | undefined,
  mergeEntry: (currentEntry: T | undefined, patchEntry: T) => T,
): Record<string, T> {
  if (patch == null) {
    return current;
  }

  const next = { ...current };
  for (const [objectId, partial] of Object.entries(patch)) {
    next[objectId] = mergeEntry(current[objectId], partial);
  }
  return next;
}

export function applyRegistryDraft(
  registry: ConfigCenterRegistryState,
  patch: ConfigCenterDraftPatch,
): ConfigCenterRegistryState {
  return {
    ...registry,
    drafts: {
      routes: mergeDraftBucket(registry.drafts.routes, patch.routes, mergeRouteDraftEntry),
      skills: mergeDraftBucket(registry.drafts.skills, patch.skills, mergeSkillDraftEntry),
      mcpServers: mergeDraftBucket(registry.drafts.mcpServers, patch.mcpServers, mergeMcpDraftEntry),
    },
    updatedAt: Date.now(),
  };
}
