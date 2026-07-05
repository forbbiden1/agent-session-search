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

  it("drops stale route fields when the agent discriminant is introduced", () => {
    const originalNow = Date.now;
    try {
      Date.now = () => 151;
      const first = applyRegistryDraft(createEmptyConfigCenterRegistry(), {
        routes: {
          "route:claude": {
            providerId: "anthropic",
            providerName: "Anthropic",
          },
        },
      });

      Date.now = () => 152;
      const second = applyRegistryDraft(first, {
        routes: {
          "route:claude": {
            agent: "claude",
          },
        },
      });

      expect(first.updatedAt).toBe(151);
      expect(second.updatedAt).toBe(152);
      expect(second.drafts.routes["route:claude"]).toEqual({
        agent: "claude",
      });
    } finally {
      Date.now = originalNow;
    }
  });

  it("deep-merges nested MCP draft fields for the same server id", () => {
    const originalNow = Date.now;
    try {
      Date.now = () => 301;
      const first = applyRegistryDraft(createEmptyConfigCenterRegistry(), {
        mcpServers: {
          "mcp:session-search": {
            label: "Agent Session Search",
            enabledByAgent: {
              codex: true,
            },
          },
        },
      });

      Date.now = () => 302;
      const second = applyRegistryDraft(first, {
        mcpServers: {
          "mcp:session-search": {
            enabledByAgent: {
              claude: true,
            },
          },
        },
      });

      expect(first.updatedAt).toBe(301);
      expect(second.updatedAt).toBe(302);
      expect(second.drafts.mcpServers["mcp:session-search"]).toEqual({
        label: "Agent Session Search",
        enabledByAgent: {
          codex: true,
          claude: true,
        },
      });
    } finally {
      Date.now = originalNow;
    }
  });

  it("drops stale route fields when the route agent discriminant changes", () => {
    const originalNow = Date.now;
    try {
      Date.now = () => 401;
      const first = applyRegistryDraft(createEmptyConfigCenterRegistry(), {
        routes: {
          "route:codex": {
            agent: "codex",
            providerId: "deepseek",
            providerName: "DeepSeek",
            apiFormat: "openai_responses",
          },
        },
      });

      Date.now = () => 402;
      const second = applyRegistryDraft(first, {
        routes: {
          "route:codex": {
            agent: "claude",
          },
        },
      });

      expect(first.updatedAt).toBe(401);
      expect(second.updatedAt).toBe(402);
      expect(second.drafts.routes["route:codex"]).toEqual({
        agent: "claude",
      });
    } finally {
      Date.now = originalNow;
    }
  });

  it("drops stale MCP template fields when the origin discriminant changes", () => {
    const originalNow = Date.now;
    try {
      Date.now = () => 501;
      const first = applyRegistryDraft(createEmptyConfigCenterRegistry(), {
        mcpServers: {
          "mcp:session-search": {
            origin: "template",
            templateId: "session-search",
            runtimeBinding: {
              kind: "node-entrypoint",
              entrypoint: "bin/agent-session-search-mcp.mjs",
            },
          },
        },
      });

      Date.now = () => 502;
      const second = applyRegistryDraft(first, {
        mcpServers: {
          "mcp:session-search": {
            origin: "imported",
          },
        },
      });

      expect(first.updatedAt).toBe(501);
      expect(second.updatedAt).toBe(502);
      expect(second.drafts.mcpServers["mcp:session-search"]).toEqual({
        origin: "imported",
      });
    } finally {
      Date.now = originalNow;
    }
  });

  it("drops stale MCP runtime binding fields when the binding kind changes", () => {
    const originalNow = Date.now;
    try {
      Date.now = () => 601;
      const first = applyRegistryDraft(createEmptyConfigCenterRegistry(), {
        mcpServers: {
          "mcp:session-search": {
            origin: "template",
            templateId: "session-search",
            runtimeBinding: {
              kind: "node-entrypoint",
              entrypoint: "bin/agent-session-search-mcp.mjs",
            },
          },
        },
      });

      Date.now = () => 602;
      const second = applyRegistryDraft(first, {
        mcpServers: {
          "mcp:session-search": {
            origin: "template",
            templateId: "session-search",
            runtimeBinding: {
              kind: "literal",
            },
          },
        },
      });

      expect(first.updatedAt).toBe(601);
      expect(second.updatedAt).toBe(602);
      expect(second.drafts.mcpServers["mcp:session-search"]).toEqual({
        origin: "template",
        templateId: "session-search",
        runtimeBinding: {
          kind: "literal",
        },
      });
    } finally {
      Date.now = originalNow;
    }
  });

});
