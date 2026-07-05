# Unified Config Center V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a dedicated Config Center that unifies user-level API route editing, user-level Skill management, and user-level MCP management for Codex and Claude Code, while surfacing project-level Skill and MCP overrides as read-only warnings.

**Architecture:** Add a new `src/core/config-center` domain that owns normalized config state, importers, drift detection, apply planning, and per-agent appliers. Wire that domain into Electron main/preload IPC, then add a dedicated renderer workspace that consumes resolved Config Center snapshots instead of raw per-feature config shapes.

**Tech Stack:** TypeScript, Electron main/preload IPC, React 19 renderer, Vitest, existing `electron-store` persistence in main, existing Codex/Claude profile helpers, existing Skill manager/sync/usage modules.

---

## File Structure

### New Core Domain Files

- Create: `src/core/config-center/types.ts`
  Defines normalized agents, routes, skills, MCP entries, overrides, drift records, snapshot shapes, and apply-plan types.
- Create: `src/core/config-center/registry.ts`
  Holds empty-registry creation and draft mutation helpers.
- Create: `src/core/config-center/templates.ts`
  Holds V1 MCP templates, including the built-in session-search MCP template.
- Create: `src/core/config-center/importers/codex.ts`
  Imports user-level Codex API route state and user-level/project-level MCP definitions from `.codex/config.toml`.
- Create: `src/core/config-center/importers/claude.ts`
  Imports user-level Claude API route state from `.claude/settings.json` and MCP definitions from `.claude.json`.
- Create: `src/core/config-center/skills.ts`
  Normalizes existing Skill scan results into Config Center user-level Skill entries and project-level Skill override hints.
- Create: `src/core/config-center/overrides.ts`
  Produces normalized read-only project override entries for Skills and MCP.
- Create: `src/core/config-center/drift.ts`
  Compares imported fingerprints and registry-applied fingerprints to detect object-level drift.
- Create: `src/core/config-center/resolver.ts`
  Merges imported state, registry state, overrides, and drift into UI-facing resolved state.
- Create: `src/core/config-center/apply-plan.ts`
  Produces object-level and file-level apply previews from dirty registry entries.
- Create: `src/core/config-center/appliers/codex.ts`
  Applies normalized Codex route and MCP state back to `~/.codex/config.toml` while preserving unrelated content.
- Create: `src/core/config-center/appliers/claude.ts`
  Applies normalized Claude route state to `~/.claude/settings.json` and MCP state to `~/.claude.json`.
- Create: `src/core/config-center/service.ts`
  Main-process orchestration entry for reload, draft updates, preview apply, and apply.
- Create: `src/core/config-center/index.ts`
  Barrel exports for the domain.

### New Tests

- Create: `src/core/config-center/registry.test.ts`
- Create: `src/core/config-center/importers.test.ts`
- Create: `src/core/config-center/overrides.test.ts`
- Create: `src/core/config-center/service.test.ts`
- Create: `src/core/config-center/apply-plan.test.ts`
- Create: `src/core/config-center/appliers.test.ts`
- Create: `src/main/config-center-ipc.test.ts`
- Create: `src/renderer/src/config-center-shell.test.ts`
- Create: `src/renderer/src/config-center-sections.test.ts`

### Main/Preload Integration

- Create: `src/main/config-center-store.ts`
  Main-owned `electron-store` persistence shim for registry snapshots and last-apply metadata.
- Modify: `src/main/index.ts`
  Instantiate the Config Center service and expose IPC handlers.
- Modify: `src/preload/index.ts`
  Add Config Center APIs to `window.sessionSearch`.

### Renderer Files

- Create: `src/renderer/src/components/config-center-dialog.tsx`
  Shell workspace for Overview / API Routes / Skills / MCP Servers.
- Create: `src/renderer/src/components/config-center-overview.tsx`
  Global status, counts, warnings, and Apply summary.
- Create: `src/renderer/src/components/config-center-api-routes.tsx`
  API route section for Codex and Claude Code.
- Create: `src/renderer/src/components/config-center-skills.tsx`
  User-level Skills section, wired to Config Center entries and existing sync actions.
- Create: `src/renderer/src/components/config-center-mcp.tsx`
  MCP section, including template-backed create flow and per-agent bindings.
- Create: `src/renderer/src/config-center-load.ts`
  Loader/helper for snapshot fetch, preview apply, and refresh orchestration.
- Modify: `src/renderer/src/App.tsx`
  Add Config Center entrypoint and state flow; stop making route/Skill/MCP surfaces independent product seams.
- Modify: `src/renderer/src/app-types.ts`
  Add Config Center dialog state and feedback types.
- Modify: `src/renderer/src/styles.css`
  Add Config Center layout and status styles.
- Modify: `README.md`
- Modify: `docs/README.en.md`
  Document the new Config Center entrypoint and its V1 scope.

---

### Task 1: Bootstrap The Config Center Domain Model

**Files:**
- Create: `src/core/config-center/types.ts`
- Create: `src/core/config-center/registry.ts`
- Create: `src/core/config-center/templates.ts`
- Create: `src/core/config-center/index.ts`
- Create: `src/core/config-center/registry.test.ts`

- [ ] **Step 1: Write the failing registry and template tests**

```ts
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
```

- [ ] **Step 2: Run the new test to confirm the module is missing**

Run: `npm test -- src/core/config-center/registry.test.ts`

Expected: FAIL with module resolution errors for `./index` or missing exports.

- [ ] **Step 3: Add normalized config-center types**

```ts
export type ConfigCenterAgent = "codex" | "claude";
export type ConfigCenterObjectStatus = "clean" | "modified" | "drifted" | "overridden" | "error";

export interface ConfigCenterRegistryState {
  version: 1;
  routes: Record<string, ConfigCenterApiRouteEntry>;
  skills: Record<string, ConfigCenterSkillEntry>;
  mcpServers: Record<string, ConfigCenterMcpServerEntry>;
  drafts: {
    routes: Record<string, Partial<ConfigCenterApiRouteEntry>>;
    skills: Record<string, Partial<ConfigCenterSkillEntry>>;
    mcpServers: Record<string, Partial<ConfigCenterMcpServerEntry>>;
  };
  lastImportedFingerprints: Record<string, string>;
  lastAppliedFingerprints: Record<string, string>;
  updatedAt: number;
}
```

- [ ] **Step 4: Add registry helpers, V1 MCP templates, and barrel exports**

```ts
export function createEmptyConfigCenterRegistry(): ConfigCenterRegistryState {
  return {
    version: 1,
    routes: {},
    skills: {},
    mcpServers: {},
    drafts: { routes: {}, skills: {}, mcpServers: {} },
    lastImportedFingerprints: {},
    lastAppliedFingerprints: {},
    updatedAt: 0,
  };
}

export function applyRegistryDraft(
  registry: ConfigCenterRegistryState,
  patch: ConfigCenterDraftPatch,
): ConfigCenterRegistryState {
  return {
    ...registry,
    drafts: applyDraftPatch(registry.drafts, patch),
    updatedAt: Date.now(),
  };
}
```

export const CONFIG_CENTER_MCP_TEMPLATES: ConfigCenterMcpTemplate[] = [
  {
    id: "session-search",
    label: "Agent Session Search",
    serverName: "agent-session-search",
    command: "node",
    args: ["bin/agent-session-search-mcp.mjs"],
    transport: "stdio",
    supportedAgents: ["codex", "claude"],
  },
  {
    id: "filesystem",
    label: "Filesystem",
    serverName: "filesystem",
    command: "npx",
    args: ["@modelcontextprotocol/server-filesystem"],
    transport: "stdio",
    supportedAgents: ["codex", "claude"],
  },
];

export * from "./types";
export * from "./templates";
```

- [ ] **Step 5: Re-run the registry test**

Run: `npm test -- src/core/config-center/registry.test.ts`

Expected: PASS with 2 tests passing.

- [ ] **Step 6: Commit the bootstrap domain model**

```bash
git add src/core/config-center/types.ts src/core/config-center/registry.ts src/core/config-center/templates.ts src/core/config-center/index.ts src/core/config-center/registry.test.ts
git commit -m "feat: bootstrap config center domain model"
```

### Task 2: Implement Importers And Project Override Detection

**Files:**
- Create: `src/core/config-center/importers/codex.ts`
- Create: `src/core/config-center/importers/claude.ts`
- Create: `src/core/config-center/skills.ts`
- Create: `src/core/config-center/overrides.ts`
- Create: `src/core/config-center/importers.test.ts`
- Create: `src/core/config-center/overrides.test.ts`

- [ ] **Step 1: Write failing importer tests for Codex, Claude, and Skill normalization**

```ts
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { importClaudeUserConfig, importCodexUserConfig, importSkillsForConfigCenter } from "./index";

describe("config center importers", () => {
  it("imports a Codex route and MCP server from config.toml", async () => {
    const codexHome = await mkdtemp(path.join(tmpdir(), "config-center-codex-"));
    try {
      await writeFile(
        path.join(codexHome, "config.toml"),
        [
          'model_provider = "deepseek"',
          'model = "deepseek-chat"',
          "",
          "[model_providers.deepseek]",
          'name = "DeepSeek"',
          'base_url = "https://api.deepseek.com/v1"',
          'wire_api = "responses"',
          "",
          "[mcp_servers.echo]",
          'command = "echo"',
          'args = ["hello"]',
          "",
        ].join("\n"),
      );

      const imported = await importCodexUserConfig({ codexHome });
      expect(imported.routes[0]).toMatchObject({ agent: "codex", providerId: "deepseek", model: "deepseek-chat" });
      expect(imported.mcpServers[0]).toMatchObject({ serverName: "echo", command: "echo", args: ["hello"] });
    } finally {
      await rm(codexHome, { recursive: true, force: true });
    }
  });
});
```

- [ ] **Step 2: Run the importer tests to verify the helpers do not exist yet**

Run: `npm test -- src/core/config-center/importers.test.ts src/core/config-center/overrides.test.ts`

Expected: FAIL with missing exports and missing modules under `src/core/config-center/importers/`.

- [ ] **Step 3: Implement Codex and Claude user-level importers**

```ts
export async function importCodexUserConfig(options: { codexHome: string }): Promise<ConfigCenterImportedAgentState> {
  const defaults = await loadCodexProfileDefaults(options.codexHome);
  const text = await readOptionalFile(path.join(options.codexHome, "config.toml"));

  return {
    routes: [normalizeCodexRoute(defaults)],
    mcpServers: parseCodexMcpServers(text, "user"),
    warnings: [],
  };
}

export async function importClaudeUserConfig(options: { claudeHome: string; homeDir: string }): Promise<ConfigCenterImportedAgentState> {
  const routeDefaults = await loadClaudeApiConfigDefaults(options.claudeHome);
  const mcpJson = await readOptionalJson(path.join(options.homeDir, ".claude.json"));

  return {
    routes: [normalizeClaudeRoute(routeDefaults)],
    mcpServers: parseClaudeMcpServers(mcpJson, "user"),
    warnings: [],
  };
}
```

- [ ] **Step 4: Normalize Skills and project overrides**

```ts
export function importSkillsForConfigCenter(snapshot: InstalledSkillsSnapshot): ConfigCenterImportedSkillsState {
  const skills = snapshot.skills
    .filter((skill) => skill.source !== "codex-system")
    .map((skill) => ({
      id: `${skill.agent}:${skill.path}`,
      agent: skill.agent,
      scope: "user" as const,
      name: skill.name,
      description: skill.description,
      sourceKind: skill.source === "claude-plugin" ? "plugin" : skill.source === "codex-shared" ? "shared" : "user",
      directoryPath: skill.directoryPath,
      rootPath: skill.rootPath,
      usageCount: skill.usageCount ?? 0,
      lastUsedAt: skill.lastUsedAt ?? null,
    }));

  return {
    skills,
    overrides: buildSkillOverrideHints(snapshot.roots, snapshot.skills),
  };
}
```

- [ ] **Step 5: Re-run importer and override tests**

Run: `npm test -- src/core/config-center/importers.test.ts src/core/config-center/overrides.test.ts`

Expected: PASS with Codex, Claude, Skill, and override cases green.

- [ ] **Step 6: Commit the importer slice**

```bash
git add src/core/config-center/importers/codex.ts src/core/config-center/importers/claude.ts src/core/config-center/skills.ts src/core/config-center/overrides.ts src/core/config-center/importers.test.ts src/core/config-center/overrides.test.ts
git commit -m "feat: import config center sources and overrides"
```

### Task 3: Add Registry Resolution, Drift Detection, And The Service Snapshot

**Files:**
- Create: `src/core/config-center/drift.ts`
- Create: `src/core/config-center/resolver.ts`
- Create: `src/core/config-center/service.ts`
- Create: `src/main/config-center-store.ts`
- Create: `src/core/config-center/service.test.ts`

- [ ] **Step 1: Write failing tests for resolved snapshots and drift detection**

```ts
import { describe, expect, it } from "vitest";
import {
  createEmptyConfigCenterRegistry,
  detectConfigCenterDrift,
  resolveConfigCenterSnapshot,
} from "./index";

describe("config center service", () => {
  it("marks a route as modified when a draft differs from imported state", () => {
    const registry = createEmptyConfigCenterRegistry();
    registry.routes["route:codex"] = {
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
    };
    registry.drafts.routes["route:codex"] = { model: "deepseek-v3" };

    const resolved = resolveConfigCenterSnapshot({ imported: { routes: [registry.routes["route:codex"]], skills: [], mcpServers: [], overrides: [], warnings: [] }, registry });
    expect(resolved.routes[0].applyStatus).toBe("modified");
  });
});
```

- [ ] **Step 2: Run the service test and confirm the missing resolver/drift/service surface**

Run: `npm test -- src/core/config-center/service.test.ts`

Expected: FAIL with missing exports for `detectConfigCenterDrift` and `resolveConfigCenterSnapshot`.

- [ ] **Step 3: Implement drift fingerprints and resolved-state merging**

```ts
export function fingerprintConfigCenterObject(value: unknown): string {
  return createHash("sha1").update(JSON.stringify(value)).digest("hex");
}

export function detectConfigCenterDrift(args: {
  importedObjects: ConfigCenterTrackedObject[];
  registry: ConfigCenterRegistryState;
}): ConfigCenterDriftEntry[] {
  return args.importedObjects.flatMap((object) => {
    const importedFingerprint = fingerprintConfigCenterObject(object);
    const appliedFingerprint = args.registry.lastAppliedFingerprints[object.id];
    if (!appliedFingerprint || appliedFingerprint === importedFingerprint) return [];
    return [{
      objectType: object.objectType,
      objectId: object.id,
      agent: object.agent,
      filePath: object.filePath,
      driftKind: "external-edit",
      detectedAt: Date.now(),
      canForceApply: true,
    }];
  });
}
```

- [ ] **Step 4: Implement the service/store boundary**

```ts
export class ConfigCenterService {
  constructor(private readonly store: ConfigCenterRegistryStore, private readonly deps: ConfigCenterDependencies) {}

  async loadSnapshot(): Promise<ConfigCenterResolvedSnapshot> {
    const imported = await this.deps.importAll();
    const registry = this.store.read();
    const drift = detectConfigCenterDrift({ importedObjects: flattenImportedObjects(imported), registry });
    return resolveConfigCenterSnapshot({ imported, registry, drift });
  }

  saveDraft(update: ConfigCenterDraftPatch): ConfigCenterRegistryState {
    const next = applyRegistryDraft(this.store.read(), update);
    this.store.write(next);
    return next;
  }
}
```

- [ ] **Step 5: Re-run the service test**

Run: `npm test -- src/core/config-center/service.test.ts`

Expected: PASS with modified-state and drift-state assertions green.

- [ ] **Step 6: Commit the snapshot-and-service slice**

```bash
git add src/core/config-center/drift.ts src/core/config-center/resolver.ts src/core/config-center/service.ts src/main/config-center-store.ts src/core/config-center/service.test.ts
git commit -m "feat: add config center service snapshot flow"
```

### Task 4: Build Apply Planning And Agent Appliers

**Files:**
- Create: `src/core/config-center/apply-plan.ts`
- Create: `src/core/config-center/appliers/codex.ts`
- Create: `src/core/config-center/appliers/claude.ts`
- Create: `src/core/config-center/apply-plan.test.ts`
- Create: `src/core/config-center/appliers.test.ts`

- [ ] **Step 1: Write failing tests for apply preview generation and per-agent write-back**

```ts
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyCodexConfigCenterState, buildConfigCenterApplyPlan } from "./index";

describe("config center apply", () => {
  it("builds an apply preview for dirty routes and MCP entries", () => {
    const preview = buildConfigCenterApplyPlan({
      dirtyObjects: [
        { id: "route:codex", objectType: "api-route", filePath: "~/.codex/config.toml" },
        { id: "mcp:echo", objectType: "mcp", filePath: "~/.claude.json" },
      ],
      drift: [],
    });

    expect(preview.affectedFiles).toEqual(["~/.codex/config.toml", "~/.claude.json"]);
    expect(preview.forceRequired).toBe(false);
  });

  it("writes Codex MCP blocks without removing unrelated route content", async () => {
    const codexHome = await mkdtemp(path.join(tmpdir(), "config-center-apply-codex-"));
    try {
      await writeFile(path.join(codexHome, "config.toml"), 'model_provider = "openai"\n');
      await applyCodexConfigCenterState({
        codexHome,
        routes: [],
        mcpServers: [{ serverName: "echo", command: "echo", args: ["hello"], enabledByAgent: { codex: true } }],
      });

      const text = await readFile(path.join(codexHome, "config.toml"), "utf8");
      expect(text).toContain('model_provider = "openai"');
      expect(text).toContain("[mcp_servers.echo]");
    } finally {
      await rm(codexHome, { recursive: true, force: true });
    }
  });
});
```

- [ ] **Step 2: Run the apply tests to confirm the planner and appliers are absent**

Run: `npm test -- src/core/config-center/apply-plan.test.ts src/core/config-center/appliers.test.ts`

Expected: FAIL with missing planner/applier exports.

- [ ] **Step 3: Implement apply preview generation**

```ts
export function buildConfigCenterApplyPlan(args: {
  dirtyObjects: ConfigCenterDirtyObject[];
  drift: ConfigCenterDriftEntry[];
}): ConfigCenterApplyPlan {
  const affectedFiles = [...new Set(args.dirtyObjects.map((object) => object.filePath))].sort();
  const forceRequired = args.drift.some((entry) => entry.canForceApply);

  return {
    affectedObjects: args.dirtyObjects,
    affectedFiles,
    backupTargets: affectedFiles,
    warnings: buildApplyWarnings(args.dirtyObjects, args.drift),
    forceRequired,
  };
}
```

- [ ] **Step 4: Implement Codex/Claude appliers with backup + verification hooks**

```ts
export async function applyCodexConfigCenterState(args: ApplyCodexConfigCenterStateOptions): Promise<void> {
  const configPath = path.join(args.codexHome, "config.toml");
  const text = await readOptionalFile(configPath);
  const withRoutes = applyResolvedCodexRoutes(text, args.routes);
  const withMcp = replaceCodexMcpServers(withRoutes, args.mcpServers.filter((server) => server.enabledByAgent.codex));
  await writeFile(configPath, ensureTrailingNewline(withMcp), "utf8");
}

export async function applyClaudeConfigCenterState(args: ApplyClaudeConfigCenterStateOptions): Promise<void> {
  await writeFile(args.settingsPath, JSON.stringify(applyClaudeRoutes(args.settingsJson, args.routes), null, 2) + "\n", "utf8");
  await writeFile(args.mcpPath, JSON.stringify(applyClaudeMcp(args.mcpJson, args.mcpServers), null, 2) + "\n", "utf8");
}
```

- [ ] **Step 5: Re-run the apply tests**

Run: `npm test -- src/core/config-center/apply-plan.test.ts src/core/config-center/appliers.test.ts`

Expected: PASS with preview, Codex preservation, and Claude write-back tests green.

- [ ] **Step 6: Commit the apply planner slice**

```bash
git add src/core/config-center/apply-plan.ts src/core/config-center/appliers/codex.ts src/core/config-center/appliers/claude.ts src/core/config-center/apply-plan.test.ts src/core/config-center/appliers.test.ts
git commit -m "feat: add config center apply planner and appliers"
```

### Task 5: Expose Config Center Through Main And Preload IPC

**Files:**
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`
- Create: `src/main/config-center-ipc.test.ts`

- [ ] **Step 1: Write the failing IPC exposure test**

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const mainSource = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
const preloadSource = readFileSync(new URL("../preload/index.ts", import.meta.url), "utf8");

describe("config center IPC", () => {
  it("exposes snapshot, draft, preview, and apply handlers through main and preload", () => {
    for (const channel of [
      "config-center:get-snapshot",
      "config-center:reload",
      "config-center:update-draft",
      "config-center:preview-apply",
      "config-center:apply",
    ]) {
      expect(mainSource).toContain(`ipcMain.handle("${channel}"`);
      expect(preloadSource).toContain(`ipcRenderer.invoke("${channel}"`);
    }
  });
});
```

- [ ] **Step 2: Run the IPC test to verify the new channels are not wired yet**

Run: `npm test -- src/main/config-center-ipc.test.ts`

Expected: FAIL because the `config-center:*` channels do not exist in `src/main/index.ts` or `src/preload/index.ts`.

- [ ] **Step 3: Instantiate Config Center in main and expose IPC handlers**

```ts
const configCenterStore = createConfigCenterStore(settingsStore);
const configCenterService = createConfigCenterService({
  store: configCenterStore,
  listProjects: () => store.listProjects(),
});

ipcMain.handle("config-center:get-snapshot", () => configCenterService.loadSnapshot());
ipcMain.handle("config-center:reload", () => configCenterService.reload());
ipcMain.handle("config-center:update-draft", (_event, patch) => configCenterService.updateDraft(patch));
ipcMain.handle("config-center:preview-apply", (_event, options) => configCenterService.previewApply(options));
ipcMain.handle("config-center:apply", (_event, options) => configCenterService.apply(options));
```

- [ ] **Step 4: Add preload bridge methods**

```ts
getConfigCenterSnapshot: () => ipcRenderer.invoke("config-center:get-snapshot"),
reloadConfigCenter: () => ipcRenderer.invoke("config-center:reload"),
updateConfigCenterDraft: (patch) => ipcRenderer.invoke("config-center:update-draft", patch),
previewConfigCenterApply: (options) => ipcRenderer.invoke("config-center:preview-apply", options),
applyConfigCenterChanges: (options) => ipcRenderer.invoke("config-center:apply", options),
```

- [ ] **Step 5: Re-run the IPC test**

Run: `npm test -- src/main/config-center-ipc.test.ts`

Expected: PASS with all new `config-center:*` channels present in main and preload.

- [ ] **Step 6: Commit the IPC bridge**

```bash
git add src/main/index.ts src/preload/index.ts src/main/config-center-ipc.test.ts
git commit -m "feat: expose config center ipc bridge"
```

### Task 6: Add The Config Center Shell And API Routes Workspace

**Files:**
- Create: `src/renderer/src/components/config-center-dialog.tsx`
- Create: `src/renderer/src/components/config-center-overview.tsx`
- Create: `src/renderer/src/components/config-center-api-routes.tsx`
- Create: `src/renderer/src/config-center-load.ts`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/app-types.ts`
- Modify: `src/renderer/src/styles.css`
- Create: `src/renderer/src/config-center-shell.test.ts`

- [ ] **Step 1: Write the failing renderer shell test**

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const appSource = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");
const shellSource = readFileSync(new URL("./components/config-center-dialog.tsx", import.meta.url), "utf8");

describe("config center shell", () => {
  it("adds a dedicated config center dialog with overview and api routes sections", () => {
    expect(appSource).toContain("const [configCenterOpen, setConfigCenterOpen] = useState(false);");
    expect(appSource).toContain("<ConfigCenterDialog");
    expect(shellSource).toContain('type ConfigCenterSection = "overview" | "routes" | "skills" | "mcp"');
    expect(shellSource).toContain("window.sessionSearch.getConfigCenterSnapshot()");
  });
});
```

- [ ] **Step 2: Run the renderer shell test and confirm the dialog does not exist**

Run: `npm test -- src/renderer/src/config-center-shell.test.ts`

Expected: FAIL because `ConfigCenterDialog` and the new state hooks are not present.

- [ ] **Step 3: Add Config Center dialog state and loader orchestration**

```ts
export type ConfigCenterFeedback = ActionStatus | null;

const [configCenterOpen, setConfigCenterOpen] = useState(false);
const [configCenterSnapshot, setConfigCenterSnapshot] = useState<ConfigCenterResolvedSnapshot | null>(null);
const [configCenterFeedback, setConfigCenterFeedback] = useState<ConfigCenterFeedback>(null);

const loadConfigCenter = useCallback(async (silent = false) => {
  if (!silent) setConfigCenterFeedback({ kind: "running", message: t("Loading Config Center...", "正在加载配置中心...") });
  const snapshot = await window.sessionSearch.getConfigCenterSnapshot();
  setConfigCenterSnapshot(snapshot);
  if (!silent) setConfigCenterFeedback(null);
}, [t]);
```

- [ ] **Step 4: Add the shell, overview, API Routes section, and styles**

```tsx
<ConfigCenterDialog
  snapshot={configCenterSnapshot}
  feedback={configCenterFeedback}
  language={language}
  onReload={() => void loadConfigCenter()}
  onClose={() => setConfigCenterOpen(false)}
  onDraftChange={(patch) => void updateConfigCenterDraft(patch)}
  onPreviewApply={() => void previewConfigCenterApply()}
  onApply={() => void applyConfigCenterChanges() }
/>
```

```tsx
const sections: Array<{ id: ConfigCenterSection; label: string }> = [
  { id: "overview", label: l("Overview", "总览") },
  { id: "routes", label: l("API Routes", "API 路由") },
  { id: "skills", label: l("Skills", "Skills") },
  { id: "mcp", label: l("MCP Servers", "MCP 服务") },
];
```

- [ ] **Step 5: Re-run the shell test**

Run: `npm test -- src/renderer/src/config-center-shell.test.ts`

Expected: PASS with the dedicated dialog, loader, and navigation sections present.

- [ ] **Step 6: Commit the shell and API Routes workspace**

```bash
git add src/renderer/src/components/config-center-dialog.tsx src/renderer/src/components/config-center-overview.tsx src/renderer/src/components/config-center-api-routes.tsx src/renderer/src/config-center-load.ts src/renderer/src/App.tsx src/renderer/src/app-types.ts src/renderer/src/styles.css src/renderer/src/config-center-shell.test.ts
git commit -m "feat: add config center shell and api routes workspace"
```

### Task 7: Add Skills And MCP Sections, Then Migrate Old Entry Points

**Files:**
- Create: `src/renderer/src/components/config-center-skills.tsx`
- Create: `src/renderer/src/components/config-center-mcp.tsx`
- Modify: `src/renderer/src/App.tsx`
- Modify: `src/renderer/src/styles.css`
- Create: `src/renderer/src/config-center-sections.test.ts`
- Modify: `README.md`
- Modify: `docs/README.en.md`

- [ ] **Step 1: Write the failing Skills/MCP section test**

```ts
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const shellSource = readFileSync(new URL("./components/config-center-dialog.tsx", import.meta.url), "utf8");
const appSource = readFileSync(new URL("./App.tsx", import.meta.url), "utf8");

describe("config center sections", () => {
  it("renders dedicated Skills and MCP sections and routes old entry points into the config center", () => {
    expect(shellSource).toContain("<ConfigCenterSkillsSection");
    expect(shellSource).toContain("<ConfigCenterMcpSection");
    expect(shellSource).toContain("Override");
    expect(appSource).toContain("setConfigCenterOpen(true)");
    expect(appSource).not.toContain("<SkillsDialog");
  });
});
```

- [ ] **Step 2: Run the section test to verify the Config Center has not absorbed Skills/MCP yet**

Run: `npm test -- src/renderer/src/config-center-sections.test.ts`

Expected: FAIL because the shell still lacks dedicated Skills/MCP sections or old entrypoints still open the legacy dialog.

- [ ] **Step 3: Implement Config Center Skills and MCP sections**

```tsx
<ConfigCenterSkillsSection
  entries={snapshot.skills}
  onRefreshUsage={() => void window.sessionSearch.refreshSkillUsage()}
  onInstallRemote={(remoteSkillId) => void window.sessionSearch.installSyncedSkill(remoteSkillId)}
  onDeleteSkill={(skillPath) => void window.sessionSearch.deleteSkill(skillPath)}
/>

<ConfigCenterMcpSection
  entries={snapshot.mcpServers}
  templates={snapshot.mcpTemplates}
  onCreateFromTemplate={(templateId) => void updateConfigCenterDraft({ kind: "create-template-mcp", templateId })}
  onToggleAgent={(serverId, agent, enabled) => void updateConfigCenterDraft({ kind: "toggle-mcp-agent", serverId, agent, enabled })}
  onDeleteServer={(serverId) => void updateConfigCenterDraft({ kind: "delete-mcp", serverId })}
/>
```

- [ ] **Step 4: Retire scattered entry points and update docs**

```tsx
<button
  type="button"
  className="toolbar-button"
  onClick={() => {
    setConfigCenterOpen(true);
    setSettingsOpen(false);
    setSkillsOpen(false);
  }}
>
  <Server size={15} />
  <span>{t("Config Center", "配置中心")}</span>
</button>
```

```md
## Config Center

Use Config Center to manage:

- Codex and Claude Code API routes
- user-level Skills
- user-level MCP servers

Project-level Skill and MCP overrides are shown as read-only warnings in V1.
```

- [ ] **Step 5: Run focused renderer verification**

Run: `npm test -- src/renderer/src/config-center-shell.test.ts src/renderer/src/config-center-sections.test.ts src/main/config-center-ipc.test.ts`

Expected: PASS with the new Config Center shell, sections, and IPC bridge all green.

- [ ] **Step 6: Run typecheck and the full focused config-center test set**

Run: `npm run typecheck`

Expected: PASS

Run: `npm test -- src/core/config-center/registry.test.ts src/core/config-center/importers.test.ts src/core/config-center/overrides.test.ts src/core/config-center/service.test.ts src/core/config-center/apply-plan.test.ts src/core/config-center/appliers.test.ts src/main/config-center-ipc.test.ts src/renderer/src/config-center-shell.test.ts src/renderer/src/config-center-sections.test.ts`

Expected: PASS

- [ ] **Step 7: Commit the renderer integration and docs**

```bash
git add src/renderer/src/components/config-center-skills.tsx src/renderer/src/components/config-center-mcp.tsx src/renderer/src/App.tsx src/renderer/src/styles.css src/renderer/src/config-center-sections.test.ts README.md docs/README.en.md
git commit -m "feat: ship config center skills and mcp sections"
```

## Self-Review

### Spec Coverage

- Dedicated Config Center domain: Tasks 1-4
- Import + registry + drift + resolve: Tasks 2-3
- Apply plans + backups + per-agent write-back: Task 4
- Main/preload bridge: Task 5
- Dedicated renderer workspace: Tasks 6-7
- API route editing: Task 6
- user-level Skills management: Task 7
- user-level MCP management + templates: Task 7
- project-level override warnings: Tasks 2, 3, and 7
- docs sync: Task 7

### Placeholder Scan

- No `TODO`, `TBD`, or "similar to task N" placeholders remain.
- Each task includes exact file paths, test commands, and commit messages.
- Code snippets cover the required new seams instead of deferring structure decisions.

### Type Consistency

- The plan uses `codex | claude` consistently for supported agents.
- Config Center object status uses `clean | modified | drifted | overridden | error` consistently.
- User-level scope is consistently modeled as `scope: "user"`.

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-07-05-unified-config-center-v1.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**
