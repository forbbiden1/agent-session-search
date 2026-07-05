import { describe, expect, it } from "vitest";
import {
  ConfigCenterService,
  applyRegistryDraft,
  createEmptyConfigCenterRegistry,
  detectConfigCenterDrift,
  fingerprintConfigCenterObject,
  resolveConfigCenterSnapshot,
  type ConfigCenterImportedState,
  type ConfigCenterRegistryStore,
  type ConfigCenterResolvedSnapshot,
} from "./index";

describe("config center service", () => {
  it("marks a route as modified when a draft differs from imported state", () => {
    const imported: ConfigCenterImportedState = {
      routes: [
        {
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
          lastImportedAt: 1,
          lastAppliedAt: null,
        },
      ],
      skills: [],
      mcpServers: [],
      overrides: [],
      warnings: [],
    };
    const registry = applyRegistryDraft(createEmptyConfigCenterRegistry(), {
      routes: {
        "route:codex": {
          agent: "codex",
          model: "deepseek-v3",
        },
      },
    });

    const resolved = resolveConfigCenterSnapshot({ imported, registry });
    expect(resolved.routes[0]).toMatchObject({
      id: "route:codex",
      model: "deepseek-v3",
      applyStatus: "modified",
    });
  });

  it("detects drift when the imported fingerprint differs from the last applied value", () => {
    const imported: ConfigCenterImportedState = {
      routes: [
        {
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
          lastImportedAt: 1,
          lastAppliedAt: null,
        },
      ],
      skills: [],
      mcpServers: [],
      overrides: [],
      warnings: [],
    };
    const registry = createEmptyConfigCenterRegistry();
    registry.lastAppliedFingerprints["route:codex"] = fingerprintConfigCenterObject({
      ...imported.routes[0],
      model: "stale-model",
    });

    const drift = detectConfigCenterDrift({ imported, registry, detectedAt: 333 });
    expect(drift).toEqual([
      expect.objectContaining({
        objectType: "api-route",
        objectId: "route:codex",
        agent: "codex",
        driftKind: "external-edit",
        detectedAt: 333,
        canForceApply: true,
      }),
    ]);
  });

  it("loads snapshots and persists draft updates through the service store", async () => {
    const imported: ConfigCenterImportedState = {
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
          source: "imported",
          applyStatus: "clean",
          lastImportedAt: 2,
          lastAppliedAt: null,
        },
      ],
      skills: [],
      mcpServers: [],
      overrides: [],
      warnings: [],
    };
    const memoryStore = createMemoryStore();
    const service = new ConfigCenterService(memoryStore, {
      importAll: async () => imported,
    });

    const initial = await service.loadSnapshot();
    expect(initial.routes[0].applyStatus).toBe("clean");

    const nextRegistry = service.updateDraft({
      routes: {
        "route:claude": {
          agent: "claude",
          model: "claude-4.5-sonnet",
        },
      },
    });
    expect(nextRegistry.drafts.routes["route:claude"]).toEqual({
      agent: "claude",
      model: "claude-4.5-sonnet",
    });

    const updated = await service.reload();
    expect(updated.routes[0]).toMatchObject({
      model: "claude-4.5-sonnet",
      applyStatus: "modified",
    });
  });
});

function createMemoryStore(
  initial = createEmptyConfigCenterRegistry(),
): ConfigCenterRegistryStore {
  let current = initial;
  return {
    read: () => current,
    write: (next) => {
      current = next;
    },
  };
}
