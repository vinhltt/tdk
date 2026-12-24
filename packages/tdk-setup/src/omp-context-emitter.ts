import { sha256Buffer, sha256File } from './checksum';
import type { ConvertTargetFile, FlatRootInstructionsRecord, MigrationFact } from './flat-claude-types';
import { ompTargetRelativePath } from './omp-target-mapper';

const OMP_CONTEXT_TARGET = ompTargetRelativePath('context', 'AGENTS.md');

export interface OmpContextEmitResult {
  files: ConvertTargetFile[];
  facts: MigrationFact[];
}

export function emitOmpContextFile(record?: FlatRootInstructionsRecord): OmpContextEmitResult {
  if (!record) {
    return {
      files: [],
      facts: [{
        layer: 1,
        status: 'note',
        source: 'CLAUDE.md',
        message: 'Consumer has no root CLAUDE.md and no AGENTS.md that stands alone; .omp/AGENTS.md was not generated.',
      }],
    };
  }

  const content = Buffer.from(`@../${record.sourceRelativePath}\n`, 'utf-8');
  return {
    files: [{
      sourcePath: record.sourcePath,
      sourceRelativePath: record.sourceRelativePath,
      targetRelativePath: OMP_CONTEXT_TARGET,
      sourceChecksum: sha256File(record.sourcePath),
      installedChecksum: sha256Buffer(content),
      content,
      part: 'context',
    }],
    facts: [{
      layer: 1,
      status: 'converted',
      source: record.sourceRelativePath,
      message: `Mapped root ${record.sourceRelativePath} to .omp/AGENTS.md through an @ import.`,
    }],
  };
}
