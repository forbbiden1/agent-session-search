# Unified Config Center Design

## Audience And Usage

This spec is for a fresh implementation agent working in `C:\Users\29768\Desktop\agent-session-search`.

The goal is to add a dedicated unified configuration center for local coding agents instead of continuing to spread API routing, Skill management, and MCP registration across unrelated settings surfaces.

The design in this document is the source of truth for V1. If an implementation tradeoff is unclear, prefer preserving the unified domain model and adapter boundaries over preserving the current UI layout.

## Problem Statement

The repository already contains three separate kinds of local agent configuration behavior:

- API route switching for Codex and Claude Code through `src/core/codex-profile.ts`, `src/core/claude-profile.ts`, and renderer dialogs.
- Skill scanning, deletion, sync, and usage tracking through `src/core/skill-manager.ts`, `src/core/skill-sync.ts`, and the existing Skills dialog.
- MCP registration for the app's own session-search server through `bin/setup-mcp.cjs` and a settings toggle.

These features work independently, but they do not form a coherent configuration product:

- The renderer understands too much about individual configuration surfaces.
- There is no single normalized model for "user-level agent configuration".
- The app cannot import and manage arbitrary user-level MCP servers.
- Project-level overrides are largely invisible.
- Apply behavior is inconsistent across API routes, Skills, and MCP.

V1 must replace this fragmented model with a dedicated configuration center that can import current user-level state, let the user manage it in one place, warn about project-level overrides, and apply changes back to real user files safely.

## Required End State

After V1 ships, the application must provide a dedicated Config Center that:

- Supports `Codex` and `Claude Code` as first-class agents.
- Uses an application-owned normalized registry as the editing model.
- Imports user-level API routes, user-level Skills, and user-level MCP servers from real local files and directories.
- Detects project-level Skill and MCP overrides from indexed local projects and surfaces them as read-only warnings.
- Lets users edit API routes and manage user-level Skills and MCP servers.
- Supports MCP templates for creating common user-level MCP servers.
- Generates safe Apply plans with backup, drift warnings, and optional force-apply.
- Writes changes back to real user-level agent files and directories, then re-imports to verify the final state.

## Explicit V1 Scope

### Supported Agents

- `Codex`
- `Claude Code`

### Supported Configuration Types

- `API Routes`
- `User-Level Skills`
- `User-Level MCP Servers`

### Supported Behavior

- API routes are editable and apply back to real files.
- Skills are management-only:
  - list
  - inspect metadata and path
  - install
  - delete
  - sync-related actions already supported by the repository
- MCP servers are management-only:
  - import existing user-level servers
  - create from templates
  - enable or disable
  - rename logical entry
  - delete
  - apply to one or more supported agents
- Project-level configuration is read-only and only used for override detection and warnings.

### Explicit V1 Non-Goals

- No project-level write support.
- No Skill content editor for `SKILL.md`, `references/`, or `scripts/`.
- No general-purpose MCP script editor.
- No full config history browser UI.
- No formal first-party support for `CodeBuddy`, `TClaude`, or `TCodex` in V1.
- No attempt to normalize every possible third-party config shape; unsupported structures should be surfaced as unsupported instead of silently rewritten.

## Product Principles

### One Unified Model

The renderer must read and edit one normalized configuration model. It must not need to understand TOML vs JSON vs directory scans.

### Real Files Still Matter

The unified center is not the only source of truth. Real user files remain authoritative outside the app. The app must import them, detect drift, and write back carefully.

### Safe By Default

Every Apply operation must create backups, explain what will change, warn about drift, and verify results by re-importing after write-back.

### Read-Only Project Awareness

Project-level config can change effective behavior. V1 must detect that fact and communicate it clearly without trying to own project-level write flows yet.

## Existing Code To Reuse

The implementation should preserve and reuse existing logic where it already matches the desired behavior:

- `src/core/codex-profile.ts`
  - user-level Codex API route import and apply behavior
- `src/core/claude-profile.ts`
  - user-level Claude Code API route import and apply behavior
- `src/core/skill-manager.ts`
  - user-level and project-level Skill discovery logic
- `src/core/skill-sync.ts`
  - remote Skill sync integration
- `src/core/skill-usage.ts`
  - Skill usage aggregation
- `bin/setup-mcp.cjs`
  - current user-level MCP registration mechanics for known agents

These modules should become adapter dependencies of the new Config Center domain instead of remaining renderer-facing product seams.

## Domain Architecture

V1 should add a dedicated Config Center domain in `src/core` and route all configuration-center UI through it.

### Recommended Domain Modules

- `src/core/config-center/types.ts`
  - normalized types for imported state, registry state, resolved state, drift, apply plans, warnings
- `src/core/config-center/registry.ts`
  - persistent application-owned registry and draft state
- `src/core/config-center/importers/`
  - per-agent importers for user-level API routes and MCP
- `src/core/config-center/skills.ts`
  - Skill import and management orchestration using existing skill manager logic
- `src/core/config-center/overrides.ts`
  - project-level override discovery and normalization
- `src/core/config-center/drift.ts`
  - object-level drift detection
- `src/core/config-center/resolver.ts`
  - merge `ImportedState`, `RegistryState`, drift, and override hints into UI-facing state
- `src/core/config-center/apply-plan.ts`
  - compute file- and object-level apply actions
- `src/core/config-center/appliers/`
  - per-agent write-back adapters
- `src/core/config-center/templates.ts`
  - MCP template catalog for V1

### Main Process Boundary

The main process owns:

- import
- drift detection
- apply planning
- backup creation
- apply execution
- post-apply verification

The renderer only owns:

- browsing normalized state
- editing draft state
- requesting preview/apply actions
- displaying warnings, overrides, and results

## Normalized Data Model

The Config Center must maintain four distinct layers of state.

### 1. Imported State

This is the latest fact snapshot imported from disk.

It contains:

- imported user-level API route state for supported agents
- imported user-level MCP state for supported agents
- imported user-level Skill state
- project-level override observations
- importer warnings for unsupported or malformed input

Imported state must never include renderer-only presentation flags.

### 2. Registry State

This is the application-owned normalized registry and draft state.

It contains:

- normalized editable objects
- pending draft changes
- last imported fingerprints
- last applied fingerprints
- local metadata such as template provenance and user-facing display preferences

Registry state exists so the app can preserve a coherent editing model even when multiple file formats differ underneath it.

### 3. Resolved State

This is the UI-facing merged state:

- imported fact
- current draft
- project override warnings
- drift state
- object capabilities such as `canDelete`, `canApply`, `canForceApply`

The renderer should consume this layer only.

### 4. Apply Plan

This is the computed write-back plan for one Apply action.

It contains:

- affected logical objects
- affected files and directories
- backup targets
- warnings
- force-apply eligibility
- per-agent actions

## Core Object Shapes

### API Route Entry

Each logical API route entry must normalize to:

- `id`
- `agent`: `codex | claude`
- `scope`: `user`
- `providerId`
- `providerName`
- `mode`: `official | custom`
- `baseUrl`
- `model`
- `apiFormat`
- `apiKeyRef`
- `enabled`
- `source`: `imported | registry | merged`
- `applyStatus`: `clean | modified | drifted | error`
- `lastImportedAt`
- `lastAppliedAt`

The renderer must not manipulate raw TOML keys such as `experimental_bearer_token` or raw Claude env keys directly.

### Skill Entry

Each logical user-level Skill entry must normalize to:

- `id`
- `agent`: `codex | claude`
- `scope`: `user`
- `name`
- `description`
- `sourceKind`: `user | plugin | shared | synced`
- `directoryPath`
- `rootPath`
- `installState`: `installed | missing | shadowed`
- `syncState`: `local-only | synced | update-available | conflict`
- `usageCount`
- `lastUsedAt`
- `projectOverrides`
- `managementFlags`

The Config Center may preview Skill metadata and paths, but V1 does not treat Skill file contents as editable domain state.

### MCP Server Entry

Each logical user-level MCP entry must normalize to:

- `id`
- `serverName`
- `templateId`
- `command`
- `args`
- `envKeys`
- `cwd`
- `transport`
- `enabledByAgent`
- `presenceByAgent`
- `agentBindings`
- `origin`: `imported | template | registry`
- `applyStatus`: `clean | modified | drifted | partial`
- `projectOverrides`

One logical MCP entry may bind to more than one supported agent. The registry must model this as a single object with multiple agent bindings, not as unrelated per-agent rows.

### Project Override Entry

Each read-only project override must normalize to:

- `id`
- `projectPath`
- `agent`
- `objectType`: `skill | mcp | api-route`
- `objectKey`
- `overrideKind`: `same-name | same-binding | higher-priority`
- `summary`

V1 only needs to persist and display project-level override hints for Skills and MCP. The type should remain open for future API-route overrides even if no V1 writer exists.

### Drift Entry

Each drift record must normalize to:

- `objectType`
- `objectId`
- `agent`
- `filePath`
- `driftKind`: `external-edit | missing-file | parse-change | partial-change`
- `detectedAt`
- `canForceApply`

## Import Flow

Opening Config Center should trigger a coordinated import sequence in the main process.

### User-Level Imports

Run these importers in parallel:

- Codex API route importer from `~/.codex/config.toml`
- Claude API route importer from `~/.claude/settings.json`
- Codex user-level MCP importer from `~/.codex/config.toml`
- Claude user-level MCP importer from `~/.claude.json`
- Skill importer from user-level directories

### Project-Level Override Imports

Separately scan indexed local projects for:

- `.codex/skills`
- `.claude/skills`
- `.codex/config.toml` for Codex project-level MCP definitions
- `.claude.json` for Claude project-level MCP definitions

This project scan must only produce override hints for V1. Any other project-level MCP config surface is out of scope for V1 and must be ignored rather than guessed.

### Registry Initialization Rules

- If a logical object has never been seen before, initialize registry state from imported state.
- If a logical object already exists in registry state, preserve the draft and update imported fingerprints.
- If an imported object disappears from disk, mark it missing instead of silently deleting the registry object.

## Resolve Flow

The resolver merges imported state and registry state into one stable UI model.

For each logical object, the resolved state must answer:

- Does the object currently exist on disk?
- Has the user modified it in the Config Center without applying yet?
- Has the object drifted since the last import or apply?
- Is it shadowed or overridden by a project-level definition?
- Can it be applied, force-applied, deleted, or only inspected?

This step is the only layer allowed to compute user-facing badges such as `Modified`, `Drifted`, `Overridden`, and `Error`.

## Apply Planning And Execution

Apply must be an explicit main-process flow and never a renderer-side direct write.

### Apply Plan Creation

When the user requests Apply:

1. Compare registry drafts to imported state.
2. Build the set of dirty logical objects.
3. Re-run drift checks for all affected objects.
4. Compute the file-level write actions and backup targets.
5. Return an Apply preview to the renderer.

### Apply Preview Requirements

The preview must summarize:

- logical objects that will change
- files and directories that will be modified
- backups that will be created
- drift warnings
- override warnings
- whether force-apply is required or optional

V1 only needs object-level and file-level summaries. It does not need a raw text diff editor.

### Apply Execution Requirements

When the user confirms Apply:

1. Create backups for every affected file or directory.
2. Execute agent-specific apply adapters.
3. Re-import affected state immediately after writes complete.
4. Verify that imported state matches the intended apply plan.
5. Update registry fingerprints and applied timestamps.

If write-back or verification fails, the app must surface the failure clearly and preserve enough backup information for manual recovery.

### Force Apply

Force Apply is allowed in V1 only for drift-related conflicts.

Force Apply must not skip:

- backup creation
- parser validation
- post-apply re-import
- post-apply verification

## Conflict Model

V1 should support exactly four conflict categories.

### External Drift

The real user-level file changed outside the app after the app last imported or applied it.

Behavior:

- warning in object list and details
- blocks ordinary Apply
- allows explicit Force Apply

### Project Override

A project-level Skill or MCP entry may shadow or override the user-level entry.

Behavior:

- read-only warning
- does not block Apply
- appears in object detail and overview counts

### Duplicate Logical Object

Two imported agent definitions appear to describe one logical object but disagree on key fields.

Behavior:

- warn and surface the mismatch
- require the unified center to take ownership on next Apply
- do not silently merge incompatible definitions

### Unsupported Parse

An importer detects a config structure V1 does not safely support.

Behavior:

- mark the object unsupported
- prevent writing that object
- never rewrite unknown structure blindly

## Backups And Recovery

Every Apply action must produce an `operationId` and store:

- backup paths
- affected files
- apply result
- verification result

V1 does not need a rich rollback UI, but it must keep recent backups available and expose enough metadata for future rollback support.

## Renderer Experience

Config Center should become a dedicated workspace, not another crowded subsection of the current settings pane.

### Entry Point

Add a distinct `Config Center` entry reachable from the main application UI. Existing scattered entry points may remain temporarily, but they should move toward launching this unified surface.

### Navigation

The V1 workspace should provide these sections:

- `Overview`
- `API Routes`
- `Skills`
- `MCP Servers`

### Global Status Bar

The top-level status area should show:

- last imported time
- unsaved changes count
- drift count
- project override count
- reload action
- apply action

### Section Behavior

#### API Routes

The user can:

- inspect imported state
- edit provider, base URL, model, format, and enabled state
- see which real files will be written on Apply

#### Skills

The user can:

- browse user-level Skills
- inspect metadata, path, usage, and sync state
- delete or install where permitted
- see read-only project override warnings

#### MCP Servers

The user can:

- browse imported user-level MCP servers
- create new entries from templates
- enable or disable bindings per supported agent
- remove entries
- see whether a server exists in one or both supported agents
- see read-only project override warnings

### Object Status Badges

V1 should keep a small stable vocabulary:

- `Clean`
- `Modified`
- `Drifted`
- `Overridden`
- `Error`

## Migration Of Existing Features

V1 should not delete working behavior immediately. It should absorb it behind new Config Center seams.

### API Route Migration

- Reuse current Codex and Claude route import/apply logic through Config Center adapters.
- Replace direct renderer ownership of route logic with Config Center requests.

### Skill Migration

- Reuse existing Skill manager, usage, and sync logic as adapter services.
- Move the current Skills dialog toward the new Config Center Skills section.

### MCP Migration

- Keep the current session-search MCP registration behavior as one template-backed MCP entry.
- Expand import and apply logic so the unified center can manage arbitrary user-level MCP entries, not only the built-in one.

## Testing Requirements

V1 must add focused tests around the new domain seams rather than relying only on existing UI tests.

### Core Tests

- importer tests for Codex API routes and MCP
- importer tests for Claude API routes and MCP
- Skill normalization tests
- project override detection tests
- drift detection tests
- apply-plan generation tests
- apply verification tests

### Adapter Tests

- Codex apply adapter tests
- Claude apply adapter tests
- MCP template expansion tests

### Renderer Tests

- Config Center loading state
- object status badge rendering
- drift warning rendering
- project override warning rendering
- apply preview rendering

## Definition Of Done

V1 is done only when all of the following are true:

- A dedicated Config Center exists in the UI.
- The renderer consumes normalized Config Center state rather than raw per-feature shapes.
- Codex and Claude Code API routes import and apply through the new domain.
- User-level Skills are manageable through the new domain.
- Arbitrary user-level MCP servers can be imported, created from templates, managed, and applied through the new domain.
- Project-level Skill and MCP overrides are surfaced as read-only warnings.
- Apply previews create backups, show warnings, and verify results by re-importing.
- Drifted objects are detected and can require Force Apply.
- Unsupported config shapes are surfaced safely instead of overwritten.

## Out-Of-Scope Follow-Ups

These belong after V1:

- project-level write support
- Skill content editing
- full MCP command and script authoring UX
- first-class CodeBuddy, TClaude, and TCodex adapters
- rollback history UI
- richer config diff viewers
