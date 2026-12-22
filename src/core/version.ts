/**
 * Pure version parsing and comparison helpers for Parky updates.
 * Accepts tags like "v1.0.12", "1.0.12", or "1.0.12-beta".
 */
export function normalizeVersionTag(tag: string): string {
  return tag.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
}

export function parseVersionParts(tag: string): number[] {
  const cleaned = normalizeVersionTag(tag);
  if (!cleaned) return [];
  return cleaned.split('.').map((segment) => {
    const n = Number.parseInt(segment, 10);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  });
}

/**
 * Returns:
 *  -1 if a < b
 *   0 if a === b
 *   1 if a > b
 */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const partsA = parseVersionParts(a);
  const partsB = parseVersionParts(b);
  const len = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < len; i++) {
    const x = partsA[i] ?? 0;
    const y = partsB[i] ?? 0;
    if (x < y) return -1;
    if (x > y) return 1;
  }
  return 0;
}

export function isNewerVersion(installedVersion: string, candidateTag: string): boolean {
  const candidateParts = parseVersionParts(candidateTag);
  if (candidateParts.length === 0) return false;
  return compareVersions(installedVersion, candidateTag) < 0;
}
