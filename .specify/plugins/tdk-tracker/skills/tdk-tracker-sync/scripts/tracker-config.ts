// Tracker config loading and the single definition of "belongs to the configured target".

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseConfigRaw } from '../../../../../scripts/ts/src/utils/config';
import { loadFeatureEnv } from '../../../../../scripts/ts/src/utils/common';
import { TRACKER_ACCESS_LEVELS, TrackerConfigSchema, type TrackerConfig } from '../../../../../scripts/ts/src/utils/types';
import { stop } from './tracker-errors';
import { canonicalJson } from './tracker-source-hash';

export type AccessLevel = (typeof TRACKER_ACCESS_LEVELS)[number];

export interface LoadedConfig {
  tracker: TrackerConfig;
  specsRoot: string;
  defaultFolder: string;
}

export function loadTrackerConfig(projectRoot: string): LoadedConfig {
  const configPath = join(projectRoot, '.specify', '.specify.json');
  if (!existsSync(configPath)) return stop('not-configured', `no .specify/.specify.json under ${projectRoot}`);
  const { raw, error } = parseConfigRaw(configPath);
  if (!raw) return stop('config-invalid', `tracker config invalid: .specify/.specify.json cannot be read (${error})`);
  if (raw['tracker'] === undefined) return stop('not-configured', 'no tracker block in .specify/.specify.json');
  const parsed = TrackerConfigSchema.safeParse(raw['tracker']);
  if (!parsed.success) {
    const reason = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'tracker'}: ${issue.message}`).join('; ');
    return stop('config-invalid', `tracker config invalid: ${reason}`);
  }
  const env = loadFeatureEnv(configPath);
  return { tracker: parsed.data, specsRoot: env.specsRoot, defaultFolder: env.defaultFolder };
}

/** Effective access: the flag may lower the configured level, never raise it. */
export function resolveAccess(tracker: TrackerConfig, requested: string | undefined): AccessLevel {
  if (requested === undefined) return tracker.access;
  const level = TRACKER_ACCESS_LEVELS.find((candidate) => candidate === requested);
  if (!level) return stop('invalid-argument', `--access must be one of ${TRACKER_ACCESS_LEVELS.join(', ')}`);
  if (TRACKER_ACCESS_LEVELS.indexOf(level) > TRACKER_ACCESS_LEVELS.indexOf(tracker.access)) {
    return stop('access-raise-refused', `--access ${level} is higher than the configured ${tracker.access}`);
  }
  return level;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const bareHost = (value: unknown): string => text(value).toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '');

/**
 * The namespace issue numbers live in, so a ledger stays valid when only sync settings change: the board
 * (`target.project` of github) is not part of it, and case that the provider ignores is folded.
 */
export function identityOf(provider: string, target: Record<string, unknown>): string {
  switch (provider) {
    case 'github': return canonicalJson({ provider, repo: text(target['repo']).toLowerCase() });
    case 'gitlab': return canonicalJson({ provider, host: bareHost(target['host']) || 'gitlab.com', project: text(target['project']).toLowerCase().replace(/^\/+|\/+$/g, '') });
    case 'jira': return canonicalJson({ provider, site: bareHost(target['site']), projectKey: text(target['projectKey']).toUpperCase() });
    case 'backlog': return canonicalJson({ provider, space: text(target['space']).toLowerCase(), projectKey: text(target['projectKey']).toUpperCase() });
    default: return canonicalJson({ provider, target });
  }
}

export function trackerIdentity(tracker: TrackerConfig): string {
  return identityOf(tracker.provider, tracker.target);
}

export interface IssueRef {
  id: string;
  url: string;
}

function githubBelongs(repo: string, { id, url }: IssueRef): boolean {
  const wanted = repo.toLowerCase();
  const fromUrl = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)$/i.exec(url);
  const fromId = /^([^#\s]+\/[^#\s]+)#(\d+)$/.exec(id);
  return !!fromUrl && !!fromId
    && fromUrl[1]!.toLowerCase() === wanted && fromId[1]!.toLowerCase() === wanted && fromUrl[2] === fromId[2];
}

/**
 * GitLab issue URLs are `https://<host>/<project>/-/...`. `host` may carry a relative URL root (`sample.com/gitlab`),
 * so the whole prefix is compared, ignoring case. No `host` means gitlab.com, like the recipe and identityOf.
 */
function gitlabBelongs(target: Record<string, unknown>, { url }: IssueRef): boolean {
  const project = text(target['project']).toLowerCase().replace(/^\/+|\/+$/g, '');
  const host = bareHost(target['host']) || 'gitlab.com';
  return url.toLowerCase().startsWith(`https://${host}/${project}/-/`);
}

/** True when the issue id/url is inside the configured tracker target. `custom` targets are not checked. */
export function belongsToTarget(tracker: TrackerConfig, ref: IssueRef): boolean {
  const target = tracker.target;
  switch (tracker.provider) {
    case 'github': return githubBelongs(String(target['repo']), ref);
    case 'gitlab': return gitlabBelongs(target, ref);
    case 'jira':
    case 'backlog': return ref.id.toUpperCase().startsWith(`${String(target['projectKey']).toUpperCase()}-`);
    case 'custom': return true;
  }
}

export function assertBelongsToTarget(tracker: TrackerConfig, ref: IssueRef, where: string): void {
  if (!belongsToTarget(tracker, ref)) {
    stop('ledger-entry-foreign-target', `${where}: issue ${ref.id} (${ref.url}) is outside the configured ${tracker.provider} target`, { id: ref.id, url: ref.url });
  }
}
