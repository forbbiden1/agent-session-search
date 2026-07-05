import type { ApiFormat, ClaudeApiFormat } from "../api-config";

export type ConfigCenterAgent = "codex" | "claude";

export type ConfigCenterObjectStatus = "clean" | "modified" | "drifted" | "overridden" | "error";

export type ConfigCenterRouteMode = "official" | "custom";

export type ConfigCenterEditableScope = "user";

export type ConfigCenterProjectScope = "project";

export type ConfigCenterEntrySource = "imported" | "registry" | "merged";

export type ConfigCenterSkillSourceKind = "user" | "plugin" | "shared" | "synced";

export type ConfigCenterMcpOrigin = "imported" | "template" | "registry";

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
  agent: ConfigCenterAgent;
  objectType: "skill" | "mcp";
  objectKey: string;
  overrideKind: "same-name" | "same-binding" | "higher-priority";
  summary: string;
}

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

export interface ConfigCenterDraftPatch {
  routes?: Record<string, Partial<ConfigCenterApiRouteEntry>>;
  skills?: Record<string, Partial<ConfigCenterSkillEntry>>;
  mcpServers?: Record<string, Partial<ConfigCenterMcpServerEntry>>;
}
