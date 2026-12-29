import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addWaitlistEntry,
  buildWaitlistCsv,
  computeWaitlistSummary,
  filterWaitlistEntries,
  removeWaitlistEntry,
  validateWaitlistInput,
  WAITLIST_CAPACITY,
  WAITLIST_NOTE_MAX_LENGTH,
  WaitlistEntry,
} from './waitlist';

test('validateWaitlistInput rejects empty, invalid, and overly long inputs', () => {
  assert.equal(validateWaitlistInput({ email: '', planIntent: 'monthly_5' }).ok, false);
  assert.equal(validateWaitlistInput({ email: 'not-an-email', planIntent: 'free' }).ok, false);
  assert.equal(
    validateWaitlistInput({
      email: 'alex@example.com',
      planIntent: 'lifetime_39',
      note: 'x'.repeat(WAITLIST_NOTE_MAX_LENGTH + 1),
    }).ok,
    false
  );

  const ok = validateWaitlistInput({
    email: '  Alex@Example.com  ',
    planIntent: 'lifetime_39',
    note: '  Deep writing sessions  ',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.email, 'Alex@Example.com');
    assert.equal(ok.normalizedEmail, 'alex@example.com');
    assert.equal(ok.note, 'Deep writing sessions');
  }
});

test('addWaitlistEntry assigns sequential spot numbers and blocks duplicates', () => {
  const first = addWaitlistEntry(
    [],
    { email: 'Sam@Parky.app', planIntent: 'monthly_5', note: 'Morning reports' },
    { nowIso: '2026-12-29T10:00:00.000Z' }
  );
  assert.equal(first.ok, true);
  if (!first.ok) return;
  assert.equal(first.entry.spotNumber, 1);

  const duplicate = addWaitlistEntry(first.entries, {
    email: 'sam@parky.app',
    planIntent: 'free',
  });
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) {
    assert.equal(duplicate.code, 'DUPLICATE_EMAIL');
    assert.equal(duplicate.existingSpot, 1);
  }

  const second = addWaitlistEntry(first.entries, {
    email: 'maya@example.com',
    planIntent: 'lifetime_39',
  });
  assert.equal(second.ok, true);
  if (second.ok) {
    assert.equal(second.entry.spotNumber, 2);
    assert.equal(second.entries.length, 2);
  }
});

test('addWaitlistEntry enforces the 50-spot cap strictly', () => {
  let entries: WaitlistEntry[] = [];
  for (let i = 1; i <= WAITLIST_CAPACITY; i += 1) {
    const res = addWaitlistEntry(entries, {
      email: `user${i}@example.com`,
      planIntent: i % 2 === 0 ? 'lifetime_39' : 'monthly_5',
    });
    assert.equal(res.ok, true);
    if (res.ok) entries = res.entries;
  }

  const summary = computeWaitlistSummary(entries);
  assert.equal(summary.total, 50);
  assert.equal(summary.remaining, 0);
  assert.equal(summary.isFull, true);
  assert.equal(summary.paidPercent, 100);

  const overflow = addWaitlistEntry(entries, {
    email: 'user51@example.com',
    planIntent: 'free',
  });
  assert.equal(overflow.ok, false);
  if (!overflow.ok) assert.equal(overflow.code, 'WAITLIST_FULL');
});

test('summary, filtering, removal, and formula-safe CSV export work accurately', () => {
  let entries: WaitlistEntry[] = [];
  const inputs = [
    { email: 'a@example.com', planIntent: 'monthly_5' as const, note: '=SUM(A1:A2)' },
    { email: 'b@example.com', planIntent: 'lifetime_39' as const, note: 'Quotes "here"' },
    { email: 'c@example.com', planIntent: 'free' as const, note: 'Client follow-ups' },
  ];

  for (const input of inputs) {
    const res = addWaitlistEntry(entries, input, { nowIso: '2026-12-29T12:00:00.000Z' });
    if (res.ok) entries = res.entries;
  }

  const summary = computeWaitlistSummary(entries);
  assert.equal(summary.paidCount, 2);
  assert.equal(summary.paidPercent, 67);
  assert.equal(summary.remaining, 47);

  assert.equal(filterWaitlistEntries(entries, 'lifetime_39', '').length, 1);
  assert.equal(filterWaitlistEntries(entries, 'all', 'follow-ups').length, 1);

  const csv = buildWaitlistCsv(entries);
  assert.match(csv, /^Spot,Email,Plan Choice,Note,Signed Up At\n/);
  assert.ok(csv.includes('"\'=SUM(A1:A2)"'));
  assert.ok(csv.includes('"Quotes ""here"""'));

  const remaining = removeWaitlistEntry(entries, entries[0].id);
  assert.equal(remaining.length, 2);
});
