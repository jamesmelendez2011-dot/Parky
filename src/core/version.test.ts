import assert from 'node:assert/strict';
import test from 'node:test';
import { compareVersions, isNewerVersion, normalizeVersionTag } from './version.ts';

test('normalizeVersionTag strips leading v and prerelease suffix', () => {
  assert.equal(normalizeVersionTag('v1.0.12'), '1.0.12');
  assert.equal(normalizeVersionTag('V2.3.4-beta.1'), '2.3.4');
  assert.equal(normalizeVersionTag(' 1.2.0+build5 '), '1.2.0');
});

test('compareVersions handles numeric segments properly', () => {
  assert.equal(compareVersions('1.0.2', '1.0.10'), -1);
  assert.equal(compareVersions('v1.0.10', '1.0.10'), 0);
  assert.equal(compareVersions('1.1.0', '1.0.99'), 1);
  assert.equal(compareVersions('1.2', '1.2.0'), 0);
});

test('isNewerVersion detects available upgrades and rejects invalid tags', () => {
  assert.equal(isNewerVersion('1.0.0', 'v1.0.1'), true);
  assert.equal(isNewerVersion('1.0.2', 'v1.0.10'), true);
  assert.equal(isNewerVersion('1.0.10', 'v1.0.10'), false);
  assert.equal(isNewerVersion('1.0.11', 'v1.0.10'), false);
  assert.equal(isNewerVersion('1.0.0', ''), false);
});
