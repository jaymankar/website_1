import test from 'node:test';
import assert from 'node:assert/strict';
import type { DiaryMessage, GuestActivityEvent } from '../types/live';
import {
  appendActivityEvent,
  formatActivitySummary,
  formatRelativeTime,
  markOptimisticMessageFailed,
  mergeMessageIdempotent,
  mergeVisitedScenes,
} from './liveActivity';

function makeMsg(overrides: Partial<DiaryMessage>): DiaryMessage {
  return {
    id: overrides.id ?? 'id-1',
    diary_id: 'diary-1',
    session_id: 'sess-1',
    client_message_id: overrides.client_message_id ?? null,
    reply_to_id: null,
    sender_role: overrides.sender_role ?? 'guest',
    content: overrides.content ?? 'Happy birthday!',
    expression: null,
    scene_index: 2,
    ai_handled_at: null,
    metadata: {},
    created_at: overrides.created_at ?? '2026-12-22T12:00:00.000Z',
    pending: overrides.pending,
    failed: overrides.failed,
  };
}

test('mergeMessageIdempotent replaces optimistic message with server row without duplicates', () => {
  const optimistic = makeMsg({
    id: 'temp-1',
    client_message_id: 'c-123',
    created_at: '2026-12-22T12:00:01.000Z',
    pending: true,
  });
  const serverRow = makeMsg({
    id: 'db-uuid-99',
    client_message_id: 'c-123',
    created_at: '2026-12-22T12:00:01.500Z',
    pending: false,
  });

  const merged = mergeMessageIdempotent([optimistic], serverRow);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'db-uuid-99');
  assert.equal(merged[0].pending, false);

  // Stale optimistic replay must not overwrite confirmed row
  const afterStale = mergeMessageIdempotent(merged, optimistic);
  assert.equal(afterStale.length, 1);
  assert.equal(afterStale[0].id, 'db-uuid-99');
  assert.equal(afterStale[0].pending, false);
});

test('mergeMessageIdempotent preserves chronological ordering and dedupes by id', () => {
  const later = makeMsg({ id: 'm2', created_at: '2026-12-22T12:05:00.000Z', content: 'second' });
  const earlier = makeMsg({ id: 'm1', created_at: '2026-12-22T12:01:00.000Z', content: 'first' });

  const list = mergeMessageIdempotent([later], earlier);
  assert.deepEqual(
    list.map((m) => m.id),
    ['m1', 'm2']
  );

  const dup = mergeMessageIdempotent(list, earlier);
  assert.equal(dup.length, 2);
});

test('markOptimisticMessageFailed flips failed flag and clears pending', () => {
  const msg = makeMsg({ id: 'temp-1', client_message_id: 'c-fail', pending: true });
  const updated = markOptimisticMessageFailed([msg], 'c-fail');
  assert.equal(updated[0].pending, false);
  assert.equal(updated[0].failed, true);
});

test('appendActivityEvent dedupes by id and sorts newest first', () => {
  const older: GuestActivityEvent = {
    id: 'ev-1',
    diaryId: 'd1',
    kind: 'joined',
    summary: 'Joined',
    createdAt: '2026-12-22T10:00:00.000Z',
  };
  const newer: GuestActivityEvent = {
    id: 'ev-2',
    diaryId: 'd1',
    kind: 'letter_opened',
    sceneIndex: 8,
    summary: 'Opened letter',
    createdAt: '2026-12-22T10:02:00.000Z',
  };

  let list = appendActivityEvent([], older);
  list = appendActivityEvent(list, newer);
  list = appendActivityEvent(list, older);
  assert.deepEqual(
    list.map((e) => e.id),
    ['ev-2', 'ev-1']
  );
});

test('mergeVisitedScenes keeps unique clamped sorted scene indices', () => {
  let visited: number[] = [];
  visited = mergeVisitedScenes(visited, 8);
  visited = mergeVisitedScenes(visited, 2);
  visited = mergeVisitedScenes(visited, 2);
  visited = mergeVisitedScenes(visited, 10);
  visited = mergeVisitedScenes(visited, 99);
  assert.deepEqual(visited, [2, 8, 10]);
});

test('formatActivitySummary and formatRelativeTime return human-readable strings', () => {
  assert.equal(formatActivitySummary('letter_opened', 8), 'Broke the wax seal and opened the letter');
  assert.equal(formatActivitySummary('scene_viewed', 2), 'Opened Our story & photos');
  assert.equal(formatRelativeTime('2026-12-22T12:00:00.000Z', Date.parse('2026-12-22T12:00:04.000Z')), 'just now');
  assert.equal(formatRelativeTime('2026-12-22T12:00:00.000Z', Date.parse('2026-12-22T12:00:45.000Z')), '45s ago');
  assert.equal(formatRelativeTime('2026-12-22T12:00:00.000Z', Date.parse('2026-12-22T12:05:00.000Z')), '5m ago');
});
