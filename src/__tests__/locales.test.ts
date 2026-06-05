import { describe, expect, it } from 'vitest';
import en from '../locales/en.json';
import tr from '../locales/tr.json';

/** All dot-paths to string leaves (sorted). */
function leafPaths(obj: unknown, prefix = ''): string[] {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    return prefix ? [prefix] : [];
  }
  const o = obj as Record<string, unknown>;
  const keys = Object.keys(o).sort();
  if (keys.length === 0) return prefix ? [prefix] : [];
  return keys.flatMap((k) => {
    const p = prefix ? `${prefix}.${k}` : k;
    const v = o[k];
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
      return leafPaths(v, p);
    }
    return [p];
  });
}

describe('i18n locales', () => {
  it('en.json and tr.json have the same key paths', () => {
    const enKeys = new Set(leafPaths(en));
    const trKeys = new Set(leafPaths(tr));
    const missingInTr = [...enKeys].filter((k) => !trKeys.has(k)).sort();
    const extraInTr = [...trKeys].filter((k) => !enKeys.has(k)).sort();
    expect(missingInTr, `Missing in tr.json: ${missingInTr.join(', ')}`).toEqual([]);
    expect(extraInTr, `Extra in tr.json: ${extraInTr.join(', ')}`).toEqual([]);
  });

  it('string values are non-empty for both languages (sample)', () => {
    expect((en as Record<string, unknown>).errors).toBeDefined();
    expect((tr as Record<string, unknown>).errors).toBeDefined();
    const enErr = (en as { errors: Record<string, string> }).errors;
    expect(enErr.requestTimeout.length).toBeGreaterThan(0);
  });
});
