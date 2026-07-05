import { createEmptyConfigCenterRegistry } from "../core/config-center/registry";
import type { ConfigCenterRegistryState, ConfigCenterRegistryStore } from "../core/config-center/types";

const CONFIG_CENTER_REGISTRY_KEY = "configCenterRegistry";

export function createConfigCenterStore(store: {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
}): ConfigCenterRegistryStore {
  return {
    read: () => normalizeRegistryState(store.get(CONFIG_CENTER_REGISTRY_KEY)),
    write: (next) => {
      store.set(CONFIG_CENTER_REGISTRY_KEY, next);
    },
  };
}

function normalizeRegistryState(value: unknown): ConfigCenterRegistryState {
  if (isRegistryState(value)) return value;
  return createEmptyConfigCenterRegistry();
}

function isRegistryState(value: unknown): value is ConfigCenterRegistryState {
  if (value == null || typeof value !== "object") return false;
  const candidate = value as Partial<ConfigCenterRegistryState>;
  return candidate.version === 1 && candidate.drafts != null;
}
