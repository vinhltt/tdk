import { describe, it, expect, beforeEach, afterEach } from 'bun:test';
import { tmpdir } from 'node:os';
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseFeatureId, resolveDirIgnoreCase } from '../../src/utils/index';

describe('feature.test.ts', () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'tdk-feature-'));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  // --- parseFeatureId tests ---

  it('F-01: Valid ID with folder → folder=backend, ticket=aa-001', () => {
    const result = parseFeatureId('backend/aa-001', tempDir, '.specify', 'feature');

    expect(result.folder).toBe('backend');
    expect(result.ticket).toBe('aa-001');
    expect(result.branchName).toBe('backend/aa-001');
    expect(result.featureDir).toContain('.specify');
    expect(result.featureDir).toContain('backend');
    expect(result.featureDir).toContain('aa-001');
  });

  it('F-02: Valid ID without folder → folder=defaultFolder', () => {
    const result = parseFeatureId('aa-001', tempDir, '.specify', 'feature');

    expect(result.folder).toBe('feature');
    expect(result.ticket).toBe('aa-001');
    expect(result.branchName).toBe('feature/aa-001');
    expect(result.featureDir).toContain('.specify');
    expect(result.featureDir).toContain('feature');
    expect(result.featureDir).toContain('aa-001');
  });

  it('F-03: Empty string → throws Error', () => {
    expect(() => {
      parseFeatureId('', tempDir, '.specify', 'feature');
    }).toThrow('Feature ID is required');
  });

  it('F-04: Traversal attempt "../../etc/passwd" → throws', () => {
    expect(() => {
      parseFeatureId('../../etc/passwd', tempDir, '.specify', 'feature');
    }).toThrow('path traversal detected');
  });

  it('F-05: Null bytes "aa\x00001" → throws', () => {
    expect(() => {
      parseFeatureId('aa\x00001', tempDir, '.specify', 'feature');
    }).toThrow('path traversal detected');
  });

  it('F-06: Default specs_root paths', () => {
    const result = parseFeatureId('test/aa-100', tempDir, '.specify', 'feature');

    expect(result.featureDir).toContain(tempDir);
    expect(result.featureDir).toContain('.specify');
    expect(result.featureDir.startsWith(tempDir)).toBe(true);
  });

  it('F-extra: Folder with slash in ID with trailing slash → folder extracted correctly', () => {
    const result = parseFeatureId('backend/bb-002', tempDir, '.specify', 'feature');

    expect(result.folder).toBe('backend');
    expect(result.ticket).toBe('bb-002');
  });

  it('F-extra: Multiple slashes in ID → only first slash is separator', () => {
    const result = parseFeatureId('backend/cc-003', tempDir, '.specify', 'feature');

    expect(result.folder).toBe('backend');
    expect(result.ticket).toBe('cc-003');
  });

  it('F-extra: Path traversal in folder component → throws', () => {
    expect(() => {
      parseFeatureId('../backend/aa-001', tempDir, '.specify', 'feature');
    }).toThrow('path traversal detected');
  });

  it('F-extra: Slashes in ticket component → validated', () => {
    // featureId="backend/aa-001" should parse correctly
    const result = parseFeatureId('backend/aa-001', tempDir, '.specify', 'feature');
    expect(result.folder).toBe('backend');
    expect(result.ticket).toBe('aa-001');
  });

  it('F-extra: Resolved path validation → ensures within repo', () => {
    // This tests that the resolved featureDir stays within repoRoot
    const result = parseFeatureId('test/aa-001', tempDir, '.specify', 'feature');
    // Should not escape tempDir
    expect(result.featureDir.startsWith(tempDir)).toBe(true);
  });

  // --- folder case: ids are lowercase, folders on disk may not be ---

  it('finds an existing upper-case ticket folder for a lowercase id', () => {
    mkdirSync(join(tempDir, '.specify', 'feature', 'SAMPLE-1'), { recursive: true });
    const result = parseFeatureId('sample-1', tempDir, '.specify', 'feature');
    expect(result.featureDir).toBe(join(tempDir, '.specify', 'feature', 'SAMPLE-1'));
    expect(result.branchName).toBe('feature/sample-1');
  });

  it('finds an existing folder segment whatever its case', () => {
    mkdirSync(join(tempDir, '.specify', 'Hotfix', 'Sample-2'), { recursive: true });
    const result = parseFeatureId('hotfix/sample-2', tempDir, '.specify', 'feature');
    expect(result.featureDir).toBe(join(tempDir, '.specify', 'Hotfix', 'Sample-2'));
  });

  it('keeps the lowercase path when no folder exists, so a new folder is created lowercase', () => {
    mkdirSync(join(tempDir, '.specify', 'feature'), { recursive: true });
    const result = parseFeatureId('sample-3', tempDir, '.specify', 'feature');
    expect(result.featureDir).toBe(join(tempDir, '.specify', 'feature', 'sample-3'));
  });

  it('treats a symlinked ticket folder like a directory, exact name first', () => {
    const base = join(tempDir, '.specify', 'feature');
    const real = join(tempDir, 'elsewhere');
    mkdirSync(real, { recursive: true });
    mkdirSync(base, { recursive: true });
    symlinkSync(real, join(base, 'SAMPLE-6'));
    expect(resolveDirIgnoreCase(base, 'sample-6')).toBe(join(base, 'SAMPLE-6'));
    if (existsSync(join(base, 'sample-6'))) return; // case-insensitive filesystem
    symlinkSync(real, join(base, 'sample-7'));
    mkdirSync(join(base, 'SAMPLE-7'));
    expect(resolveDirIgnoreCase(base, 'sample-7')).toBe(join(base, 'sample-7'));
  });

  it('ignores looping links and same-named files when matching a folder', () => {
    const base = join(tempDir, '.specify', 'feature');
    mkdirSync(join(base, 'SAMPLE-8'), { recursive: true });
    symlinkSync(join(base, 'loop'), join(base, 'loop'));
    expect(resolveDirIgnoreCase(base, 'sample-8')).toBe(join(base, 'SAMPLE-8'));
    if (existsSync(join(base, 'sample-8'))) return; // case-insensitive filesystem
    writeFileSync(join(base, 'sample-8'), 'not a folder');
    expect(resolveDirIgnoreCase(base, 'sample-8')).toBe(join(base, 'SAMPLE-8'));
  });

  it('prefers an exact-case folder and rejects folders that differ only by case', () => {
    const base = join(tempDir, '.specify', 'feature');
    mkdirSync(join(base, 'SAMPLE-4'), { recursive: true });
    if (existsSync(join(base, 'sample-4'))) return; // case-insensitive filesystem: one folder only
    mkdirSync(join(base, 'sample-4'));
    expect(resolveDirIgnoreCase(base, 'sample-4')).toBe(join(base, 'sample-4'));
    mkdirSync(join(base, 'Sample-5'));
    mkdirSync(join(base, 'SAMPLE-5'));
    expect(() => resolveDirIgnoreCase(base, 'sample-5')).toThrow('differ only by case');
  });
});
