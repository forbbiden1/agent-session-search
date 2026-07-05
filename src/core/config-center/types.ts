export type ConfigCenterAgent = "codex" | "claude";

export type ConfigCenterObjectStatus = "clean" | "modified" | "drifted" | "overridden" | "error";

export interface ConfigCenterApiRouteEntry {
  id: string;
  agent: ConfigCenterAgent;
  scope: "user" | "project";
  providerId: string;
  providerName: string;
  mode: string;
  baseUrl: string;
  model: string;
  apiFormat: string;
  apiKeyRef: string;
  enabled: boolean;
  source: string;
  applyStatus: ConfigCenterObjectStatus;
  lastImportedAt: number | null;
  lastAppliedAt: number | null;
}

export interface ConfigCenterSkillEntry {
  id: string;
  agent: ConfigCenterAgent;
  scope: "user" | "project";
  name: string;
  description: string;
  sourceKind: string;
  directoryPath: string;
  rootPath: string;
  usageCount: number;
  lastUsedAt: number | null;
  applyStatus: ConfigCenterObjectStatus;
}

export type ConfigCenterMcpTransport = "stdio" | "sse" | "streamable-http";

export interface ConfigCenterMcpServerEntry {
  id: string;
  serverName: string;
  label: string;
  command: string;
  args: string[];
  transport: ConfigCenterMcpTransport;
  supportedAgents: ConfigCenterAgent[];
  enabledByAgent: Partial<Record<ConfigCenterAgent, boolean>>;
  scope?: "user" | "project";
  source?: string;
  applyStatus?: ConfigCenterObjectStatus;
}

export interface ConfigCenterMcpTemplate {
  id: string;
  label: string;
  serverName: string;
  command: string;
  args: string[];
  transport: ConfigCenterMcpTransport;
  supportedAgents: ConfigCenterAgent[];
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
