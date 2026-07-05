import { describe, expect, it } from "vitest";
import { buildConfigCenterApplyPlan } from "./index";

describe("config center apply plan", () => {
  it("builds an apply preview for dirty routes and MCP entries", () => {
    const preview = buildConfigCenterApplyPlan({
      dirtyObjects: [
        { id: "route:codex", objectType: "api-route", filePath: "~/.codex/config.toml" },
        { id: "mcp:echo", objectType: "mcp", filePath: "~/.claude.json" },
      ],
      drift: [],
    });

    expect(preview.affectedFiles).toEqual(["~/.claude.json", "~/.codex/config.toml"]);
    expect(preview.backupTargets).toEqual(["~/.claude.json", "~/.codex/config.toml"]);
    expect(preview.forceRequired).toBe(false);
    expect(preview.affectedObjects).toEqual([
      { id: "route:codex", objectType: "api-route", filePath: "~/.codex/config.toml" },
      { id: "mcp:echo", objectType: "mcp", filePath: "~/.claude.json" },
    ]);
  });

  it("requires force apply when any drifted object can force apply", () => {
    const preview = buildConfigCenterApplyPlan({
      dirtyObjects: [
        { id: "route:codex", objectType: "api-route", filePath: "~/.codex/config.toml" },
      ],
      drift: [
        {
          objectType: "api-route",
          objectId: "route:codex",
          agent: "codex",
          filePath: "~/.codex/config.toml",
          driftKind: "external-edit",
          detectedAt: 1,
          canForceApply: true,
        },
      ],
    });

    expect(preview.forceRequired).toBe(true);
    expect(preview.warnings).toEqual([
      expect.stringContaining("route:codex"),
    ]);
  });
});
