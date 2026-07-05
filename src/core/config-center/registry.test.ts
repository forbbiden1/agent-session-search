import { describe, expect, it } from "vitest";
import {
  CONFIG_CENTER_MCP_TEMPLATES,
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
});
