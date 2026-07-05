import type { ConfigCenterApplyPlan, ConfigCenterDirtyObject, ConfigCenterDriftEntry } from "./types";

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
    warnings: args.drift.map((entry) => `Drift detected for ${entry.objectId} at ${entry.filePath ?? "unknown file"}.`),
    forceRequired,
  };
}
