import { codexScriptTarget, codexSkillTarget, isCodexInternalSkillEntrypoint } from './codex-target-mapper';
import { buildRuntimeAssetMap, transformRuntimeAssetContent } from './runtime-asset-transform';
import type { CodexConvertFile, CodexConvertPlugin } from './codex-convert-ir';
import type { DiscoveredPluginFile } from './types';

type RuntimeAssetMap = ReturnType<typeof buildRuntimeAssetMap>;

function assetFile(plugin: string, file: CodexConvertFile, targetRelativePath: string): DiscoveredPluginFile {
  return {
    plugin,
    sourceRelativePath: file.sourceRelativePath,
    sourcePath: file.sourcePath,
    sourceChecksum: file.checksum,
    targetRelativePath,
  };
}

function skillRelativePath(file: CodexConvertFile): string {
  return file.sourceRelativePath.split('/').slice(2).join('/');
}

/**
 * Codex does not substitute `${CLAUDE_PLUGIN_ROOT}` or `${CLAUDE_SKILL_DIR}` in skill text.
 * Install copies package files to fixed consumer paths (`.codex/scripts/<plugin>/`,
 * `.agents/skills/<skill>/`), so the references are resolved at convert time against
 * those paths. Install-time prefix branding then renames both the text and the targets.
 */
export function buildCodexRuntimeAssetMap(plugin: CodexConvertPlugin): RuntimeAssetMap {
  const files: DiscoveredPluginFile[] = [];
  for (const script of plugin.scripts) {
    files.push(assetFile(plugin.name, script, codexScriptTarget(plugin.name, script.sourceRelativePath.slice('scripts/'.length))));
  }
  for (const skill of plugin.skills) {
    for (const file of skill.files) {
      const relative = skillRelativePath(file);
      if (isCodexInternalSkillEntrypoint(skill.name, relative)) continue;
      files.push(assetFile(plugin.name, file, codexSkillTarget(skill.name, relative)));
    }
  }
  return buildRuntimeAssetMap(files);
}

export function resolveCodexSkillFile(plugin: CodexConvertPlugin, skillName: string, file: CodexConvertFile, map: RuntimeAssetMap): Buffer {
  const target = assetFile(plugin.name, file, codexSkillTarget(skillName, skillRelativePath(file)));
  return transformRuntimeAssetContent(target, file.content, map);
}
