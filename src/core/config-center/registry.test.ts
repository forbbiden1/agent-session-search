import { describe, expect, it } from "vitest";
import {
  CONFIG_CENTER_MCP_TEMPLATES,
  applyRegistryDraft,
  createEmptyConfigCenterRegistry,
  type ConfigCenterRegistryState,
} from "./index";

describe("config center registry", () => {
  it("creates a stable empty registry snapshot", () => {
    const snapshot = createEmptyConfigCenterRegistry();

    expect(snapshot).toEqual<ConfigCenterRegistryState>({
      version: 1,
      routes: {},
      skills: {},
      mcpServers: {},
      drafts: { routes: {}, skills: {}, mcpServers: {} },
      lastImportedFingerprints: {},
      lastAppliedFingerprints: {},
      updatedAt: 0,
    });
  });

  it("ships built-in MCP templates including session search", () => {
    expect(CONFIG_CENTER_MCP_TEMPLATES.map((template) => template.id)).toEqual(
      expect.arrayContaining(["session-search", "filesystem", "github"]),
    );
  });

  it("deep-merges draft patches for the same route id", () => {
    const originalNow = Date.now;
    try {
      Date.now = () => 101;
      const first = applyRegistryDraft(createEmptyConfigCenterRegistry(), {
        routes: {
          "route:codex": {
            providerId: "deepseek",
            providerName: "DeepSeek",
            model: "deepseek-chat",
          },
        },
      });

      Date.now = () => 202;
      const second = applyRegistryDraft(first, {
        routes: {
          "route:codex": {
            baseUrl: "https://api.deepseek.com/v1",
          },
        },
      });

      expect(first.updatedAt).toBe(101);
      expect(second.updatedAt).toBe(202);
      expect(second.drafts.routes["route:codex"]).toEqual({
        providerId: "deepseek",
        providerName: "DeepSeek",
        model: "deepseek-chat",
        baseUrl: "https://api.deepseek.com/v1",
      });
    } finally {
      Date.now = originalNow;
    }
  });
});
