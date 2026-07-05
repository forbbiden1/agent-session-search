import { applyRegistryDraft } from "./registry";
import { detectConfigCenterDrift } from "./drift";
import { resolveConfigCenterSnapshot } from "./resolver";
import type {
  ConfigCenterDraftPatch,
  ConfigCenterImportedState,
  ConfigCenterRegistryState,
  ConfigCenterRegistryStore,
  ConfigCenterResolvedSnapshot,
} from "./types";

export interface ConfigCenterServiceDependencies {
  importAll(): Promise<ConfigCenterImportedState>;
}

export class ConfigCenterService {
  constructor(
    private readonly store: ConfigCenterRegistryStore,
    private readonly deps: ConfigCenterServiceDependencies,
  ) {}

  async loadSnapshot(): Promise<ConfigCenterResolvedSnapshot> {
    const imported = await this.deps.importAll();
    const registry = this.store.read();
    const drift = detectConfigCenterDrift({ imported, registry });
    return resolveConfigCenterSnapshot({ imported, registry, drift });
  }

  async reload(): Promise<ConfigCenterResolvedSnapshot> {
    return this.loadSnapshot();
  }

  updateDraft(patch: ConfigCenterDraftPatch): ConfigCenterRegistryState {
    const next = applyRegistryDraft(this.store.read(), patch);
    this.store.write(next);
    return next;
  }
}
