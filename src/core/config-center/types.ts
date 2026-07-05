import type { ApiFormat, ClaudeApiFormat } from "../api-config";

export type ConfigCenterAgent = "codex" | "claude";

export type ConfigCenterObjectStatus = "clean" | "modified" | "drifted" | "overridden" | "error";

export type ConfigCenterRouteMode = "official" | "custom";

export type ConfigCenterEditableScope = "user";

export type ConfigCenterProjectScope = "project";

export type ConfigCenterEntrySource = "imported" | "registry" | "merged";

export type ConfigCenterSkillSourceKind = "user" | "plugin" | "shared" | "synced";

export type ConfigCenterMcpOrigin = "imported" | "template" | "registry";

export type ConfigCenterObjectType = "api-route" | "skill" | "mcp";

export type ConfigCenterMcpTemplateRuntimeBinding =
  | {
      kind: "literal";
    }
  | {
      kind: "node-entrypoint";
      entrypoint: string;
    };

export interface ConfigCenterApiRouteEntryBase {
  id: string;
  agent: ConfigCenterAgent;
  scope: ConfigCenterEditableScope;
  providerId: string;
  providerName: string;
  mode: ConfigCenterRouteMode;
  baseUrl: string;
  model: string;
  apiFormat: ApiFormat | ClaudeApiFormat;
  apiKeyRef: string;
  enabled: boolean;
  source: ConfigCenterEntrySource;
  applyStatus: ConfigCenterObjectStatus;
  lastImportedAt: number | null;
  lastAppliedAt: number | null;
}

export interface ConfigCenterCodexApiRouteEntry extends ConfigCenterApiRouteEntryBase {
  agent: "codex";
  apiFormat: ApiFormat;
}

export interface ConfigCenterClaudeApiRouteEntry extends ConfigCenterApiRouteEntryBase {
  agent: "claude";
  apiFormat: ClaudeApiFormat;
}

export type ConfigCenterApiRouteEntry =
  | ConfigCenterCodexApiRouteEntry
  | ConfigCenterClaudeApiRouteEntry;

type ConfigCenterApiRouteDraftCommon = Partial<
  Omit<ConfigCenterApiRouteEntryBase, "agent" | "apiFormat">
>;

export interface ConfigCenterApiRouteDraftWithoutAgent extends ConfigCenterApiRouteDraftCommon {
  agent?: undefined;
  apiFormat?: never;
}

export interface ConfigCenterCodexApiRouteDraft extends ConfigCenterApiRouteDraftCommon {
  agent: "codex";
  apiFormat?: ApiFormat;
}

export interface ConfigCenterClaudeApiRouteDraft extends ConfigCenterApiRouteDraftCommon {
  agent: "claude";
  apiFormat?: ClaudeApiFormat;
}

export type ConfigCenterApiRouteDraft =
  | ConfigCenterApiRouteDraftWithoutAgent
  | ConfigCenterCodexApiRouteDraft
  | ConfigCenterClaudeApiRouteDraft;

export interface ConfigCenterSkillEntry {
  id: string;
  agent: ConfigCenterAgent;
  scope: ConfigCenterEditableScope;
  name: string;
  description: string;
  sourceKind: ConfigCenterSkillSourceKind;
  directoryPath: string;
  rootPath: string;
  usageCount: number;
  lastUsedAt: number | null;
  applyStatus: ConfigCenterObjectStatus;
}

export type ConfigCenterSkillDraft = Partial<ConfigCenterSkillEntry>;

export type ConfigCenterMcpTransport = "stdio" | "sse" | "streamable-http";

export interface ConfigCenterMcpServerEntryBase {
  id: string;
  serverName: string;
  label: string;
  command: string;
  args: string[];
  transport: ConfigCenterMcpTransport;
  supportedAgents: ConfigCenterAgent[];
  enabledByAgent: Partial<Record<ConfigCenterAgent, boolean>>;
  scope: ConfigCenterEditableScope;
  source: ConfigCenterEntrySource;
  applyStatus: ConfigCenterObjectStatus;
  origin: ConfigCenterMcpOrigin;
}

export interface ConfigCenterTemplateBackedMcpServerEntry extends ConfigCenterMcpServerEntryBase {
  origin: "template";
  templateId: string;
  runtimeBinding: ConfigCenterMcpTemplateRuntimeBinding;
}

export interface ConfigCenterImportedMcpServerEntry extends ConfigCenterMcpServerEntryBase {
  origin: Exclude<ConfigCenterMcpOrigin, "template">;
  templateId?: never;
  runtimeBinding?: never;
}

export type ConfigCenterMcpServerEntry =
  | ConfigCenterTemplateBackedMcpServerEntry
  | ConfigCenterImportedMcpServerEntry;

export type ConfigCenterMcpTemplateRuntimeBindingDraft =
  | {
      kind: "literal";
    }
  | {
      kind: "node-entrypoint";
      entrypoint: string;
    };

type ConfigCenterMcpServerDraftCommon = Partial<
  Omit<ConfigCenterMcpServerEntryBase, "origin" | "enabledByAgent">
> & {
  enabledByAgent?: Partial<Record<ConfigCenterAgent, boolean>>;
};

export interface ConfigCenterMcpServerDraftWithoutOrigin extends ConfigCenterMcpServerDraftCommon {
  origin?: undefined;
  templateId?: never;
  runtimeBinding?: never;
}

export interface ConfigCenterTemplateBackedMcpServerDraft extends ConfigCenterMcpServerDraftCommon {
  origin: "template";
  templateId: string;
  runtimeBinding?: ConfigCenterMcpTemplateRuntimeBindingDraft;
}

export interface ConfigCenterImportedMcpServerDraft extends ConfigCenterMcpServerDraftCommon {
  origin: Exclude<ConfigCenterMcpOrigin, "template">;
  templateId?: never;
  runtimeBinding?: never;
}

export type ConfigCenterMcpServerDraft =
  | ConfigCenterMcpServerDraftWithoutOrigin
  | ConfigCenterTemplateBackedMcpServerDraft
  | ConfigCenterImportedMcpServerDraft;

export interface ConfigCenterMcpTemplate {
  id: string;
  label: string;
  serverName: string;
  command: string;
  args: string[];
  transport: ConfigCenterMcpTransport;
  supportedAgents: ConfigCenterAgent[];
  runtimeBinding: ConfigCenterMcpTemplateRuntimeBinding;
}

export interface ConfigCenterProjectOverrideEntry {
  id: string;
  scope: ConfigCenterProjectScope;
  projectPath: string;
  agent: ConfigCenterAgent;
  objectType: "skill" | "mcp";
  objectKey: string;
  overrideKind: "same-name" | "same-binding" | "higher-priority";
  summary: string;
}

export interface ConfigCenterImportedAgentState {
  routes: ConfigCenterApiRouteEntry[];
  mcpServers: ConfigCenterMcpServerEntry[];
  warnings: string[];
}

export interface ConfigCenterImportedSkillsState {
  skills: ConfigCenterSkillEntry[];
  overrides: ConfigCenterProjectOverrideEntry[];
}

export interface ConfigCenterImportedState extends ConfigCenterImportedSkillsState {
  routes: ConfigCenterApiRouteEntry[];
  mcpServers: ConfigCenterMcpServerEntry[];
  warnings: string[];
}

export interface ConfigCenterDriftEntry {
  objectType: ConfigCenterObjectType;
  objectId: string;
  agent: ConfigCenterAgent;
  filePath: string | null;
  driftKind: "external-edit";
  detectedAt: number;
  canForceApply: boolean;
}

export interface ConfigCenterResolvedSnapshot extends ConfigCenterImportedState {
  drift: ConfigCenterDriftEntry[];
}

export interface ConfigCenterRegistryStore {
  read(): ConfigCenterRegistryState;
  write(next: ConfigCenterRegistryState): void;
}

export interface ConfigCenterDirtyObject {
  id: string;
  objectType: ConfigCenterObjectType;
  filePath: string;
}

export interface ConfigCenterApplyPlan {
  affectedObjects: ConfigCenterDirtyObject[];
  affectedFiles: string[];
  backupTargets: string[];
  warnings: string[];
  forceRequired: boolean;
}

export interface ConfigCenterRegistryState {
  version: 1;
  routes: Record<string, ConfigCenterApiRouteEntry>;
  skills: Record<string, ConfigCenterSkillEntry>;
  mcpServers: Record<string, ConfigCenterMcpServerEntry>;
  drafts: {
    routes: Record<string, ConfigCenterApiRouteDraft>;
    skills: Record<string, ConfigCenterSkillDraft>;
    mcpServers: Record<string, ConfigCenterMcpServerDraft>;
  };
  lastImportedFingerprints: Record<string, string>;
  lastAppliedFingerprints: Record<string, string>;
  updatedAt: number;
}

export interface ConfigCenterDraftPatch {
  routes?: Record<string, ConfigCenterApiRouteDraft>;
  skills?: Record<string, ConfigCenterSkillDraft>;
  mcpServers?: Record<string, ConfigCenterMcpServerDraft>;
}
