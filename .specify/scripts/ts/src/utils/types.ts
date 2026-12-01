// Zod schemas + TypeScript types for .specify.json configuration
// Source of truth: all config types derived from Zod schemas via z.infer<>

import { z } from 'zod';

// --- Sub-schemas ---

export const ModuleSchema = z.object({
  name: z.string().regex(/^[a-zA-Z0-9._-]+$/, 'alphanumeric, dots, hyphens only').describe('Module identifier used by TDK commands.'),
  path: z.string().min(1).refine(p => !p.includes('..'), 'path traversal (..) not allowed').describe('Module path relative to its sub-workspace.'),
});

export const SubWorkspaceSchema = z.object({
  name: z.string().min(1).describe('Sub-workspace identifier.'),
  path: z.string().min(1).describe('Sub-workspace path relative to the workspace root.'),
  modules: z.array(ModuleSchema).optional().describe('Optional modules inside this sub-workspace.'),
  hasModules: z.boolean().optional().describe('Whether this sub-workspace should be treated as modular.'),
});

export const ArchitectureSchema = z.object({
  type: z.enum(['monolith', 'modular-monolith', 'microservices', 'layered-application']).describe('Workspace architecture pattern.'),
  description: z.string().optional().describe('Optional human-readable architecture summary.'),
  stack: z.record(z.unknown()).optional().describe('Technology stack metadata.'),
  layers: z.array(z.record(z.unknown())).optional().describe('Architecture layer metadata.'),
  communication: z.record(z.unknown()).optional().describe('Service communication metadata.'),
  deployment: z.record(z.unknown()).optional().describe('Deployment metadata.'),
});

export const RulesPathSchema = z.object({
  path: z.string().default('.specify/rules').describe('Directory containing Markdown rule files, relative to the workspace root.'),
}).describe('Rules directory configuration.');

export const RulesConfigSchema = z.union([
  RulesPathSchema,
  z.array(z.unknown()).describe('Legacy inline rule definitions. Prefer rules.path for file-backed rules.'),
]).describe('Workspace rules configuration.');

// --- Tracker sync config ---

export const TRACKER_PROVIDERS = ['github', 'gitlab', 'jira', 'backlog', 'custom'] as const;
export const TRACKER_ACCESS_LEVELS = ['readonly', 'comment', 'write'] as const;
/** Mirrors LIFECYCLE_STATUSES in commands/util/plan-root-status.ts; a parity test keeps them equal. */
export const TRACKER_LIFECYCLE_STATUSES = [
  'draft', 'ready', 'planned', 'in_progress', 'blocked', 'done', 'cancelled', 'archived',
] as const;

const LifecycleStatusEnum = z.enum(TRACKER_LIFECYCLE_STATUSES);

const TRACKER_TARGET_SHAPES = {
  github: z.object({
    repo: z.string().regex(/^[^/\s]+\/[^/\s]+$/, 'must look like owner/name'),
    project: z.object({ owner: z.string().min(1), number: z.number().int().positive() }).optional(),
  }),
  gitlab: z.object({ project: z.string().min(1), host: z.string().min(1).optional() }),
  jira: z.object({ projectKey: z.string().min(1), site: z.string().min(1).optional() }),
  backlog: z.object({ space: z.string().min(1), projectKey: z.string().min(1) }),
} as const;

export const TrackerConfigSchema = z.object({
  provider: z.enum(TRACKER_PROVIDERS).describe('Issue tracker provider.'),
  access: z.enum(TRACKER_ACCESS_LEVELS).describe('Highest write level TDK may use against the tracker.'),
  target: z.record(z.unknown()).describe('Provider-specific tracker target. github: {repo, project?}; gitlab: {project, host?}; jira: {projectKey, site?}; backlog: {space, projectKey}; custom: any object.'),
  auto: z.boolean().default(false).describe('Run tracker sync automatically after each skill that offers it, without asking for confirmation.'),
  authoring: z.object({
    epic: z.string().optional(),
    seed: z.string().optional(),
    spec: z.string().optional(),
  }).optional().describe('Optional template file paths, inside the workspace, for epic, seed and spec issue content.'),
  recipe: z.string().nullable().default(null).describe('Optional recipe file path, inside the workspace, that overrides the provider recipe. Required when provider is custom.'),
  createAt: z.enum(['specify', 'clarify']).default('specify').describe('Workflow step that creates the tracker issue.'),
  ticketIsIssueKey: z.boolean().default(false).describe('Treat the TDK ticket id as the tracker issue key.'),
  statusMap: z.record(LifecycleStatusEnum, z.string().min(1)).optional().describe('Maps lifecycle statuses to tracker status names.'),
  closeOn: z.array(LifecycleStatusEnum).default([]).describe('Lifecycle statuses that close the tracker issue.'),
}).superRefine((tracker, ctx) => {
  if (tracker.provider === 'custom') return;
  const result = TRACKER_TARGET_SHAPES[tracker.provider].safeParse(tracker.target);
  if (result.success) return;
  for (const issue of result.error.issues) {
    ctx.addIssue({ ...issue, path: ['target', ...issue.path] });
  }
}).describe('Opt-in issue tracker sync settings.');

// --- Main config schema ---
// [V4-1, V4-6] Use .parse() (strict). Unknown keys stripped.
// Plugins must define fields in this schema.

export const SpecifyConfigSchema = z.object({
  version: z.string().default('1.0').describe('TDK config schema version.'),
  name: z.string().min(1).describe('Workspace name shown in config detection output.'),
  architecture: ArchitectureSchema.optional().describe('Optional architecture metadata.'),
  docs: z.object({
    path: z.string().default('.specify/configurations').describe('Project documentation path relative to the workspace root.'),
    sync: z.object({
      backup: z.boolean().default(true).describe('Create backups before docs sync writes.'),
      exclude: z.array(z.string()).optional().describe('Docs sync exclusion globs.'),
    }).optional().describe('Documentation sync settings.'),
    rules: z.array(z.string()).optional().describe('Documentation rule file references.'),
  }).optional().describe('Documentation settings.'),
  memory: z.object({
    path: z.string().default('.specify/memory').describe('Memory storage path relative to the workspace root.'),
    allowExternal: z.boolean().default(false).describe('Allow memory.path to resolve outside the workspace root.'),
    // A malformed reader must not make parseConfig fail for every TDK command. It parses as
    // absent here, and the memory runtime reports it to the user through the Status Block.
    reader: z.discriminatedUnion('backend', [
      z.object({
        backend: z.literal('file').describe('Read memory from files only.'),
      }),
      z.object({
        backend: z.literal('obsidian-cli').describe('Nominate free-text memory candidates with the Obsidian CLI.'),
        vault: z.string().regex(/^[A-Za-z0-9 ._-]{1,64}$/).describe('Obsidian vault id or name whose root is the memory root.'),
        onUnavailable: z.enum(['ask', 'fallback', 'fail']).default('ask').describe('What to do when the Obsidian CLI is unavailable.'),
      }),
    ]).optional().catch(undefined).describe('Optional memory read backend. Absent means file.'),
  }).default({ path: '.specify/memory', allowExternal: false }).describe('TDK memory settings.'),
  git: z.object({
    mainBranch: z.string().default('master').describe('Main branch name used by TDK workflows.'),
    prefixList: z.string().default('feat').describe('Default ticket or branch prefix list.'),
  }).optional().describe('Git workflow settings.'),
  specs: z.object({
    root: z.string().default('.specify').describe('Root folder for generated specs.'),
    defaultFolder: z.string().default('feature').describe('Default folder for generated feature specs.'),
    ticketFormat: z.string().default('^([a-zA-Z]+/)?([a-zA-Z]+)-([0-9]+)$').describe('Regular expression used to parse ticket identifiers.'),
  }).optional().describe('Specification generation settings.'),
  changelog: z.object({
    exclude: z.array(z.string()).optional().describe('Changelog exclusion globs.'),
  }).optional().describe('Changelog settings.'),
  subWorkspaces: z.array(SubWorkspaceSchema).optional().describe('Child workspaces managed by this TDK config.'),
  rules: RulesConfigSchema.optional(),
  metadata: z.record(z.unknown()).optional().describe('Plugin-specific metadata.'),
  commands: z.record(z.unknown()).optional().describe('Plugin-specific command metadata.'),
  validation: z.object({
    hook: z.string().optional().describe('Optional validation hook command.'),
    timeout: z.number().default(30).describe('Validation hook timeout in seconds.'),
    failBehavior: z.enum(['exit', 'warn']).default('exit').describe('Behavior when validation fails.'),
  }).optional().describe('Validation hook settings.'),
  tracker: TrackerConfigSchema.optional().catch(undefined),
  // [RT3-10] test config for tdk-test-api plugin
  test: z.record(z.unknown()).optional().describe('tdk-test-api plugin settings.'),
  logLevel: z.enum([
    'Trace', 'Debug', 'Information', 'Warning', 'Error', 'Critical',
  ]).default('Information').describe('TDK logging level.'),
});

// --- Inferred TypeScript types ---

export type SpecifyConfig = z.infer<typeof SpecifyConfigSchema>;
export type SubWorkspace = z.infer<typeof SubWorkspaceSchema>;
export type Module = z.infer<typeof ModuleSchema>;
export type Architecture = z.infer<typeof ArchitectureSchema>;
export type TrackerConfig = z.infer<typeof TrackerConfigSchema>;
