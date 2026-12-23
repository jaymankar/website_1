import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GUEST_SESSION_PAUSED_MESSAGE,
  evaluateGuestAccessGate,
  extractGuestSessionEnabled,
} from './guestAccess.ts';

describe('server guestAccess helpers', () => {
  it('defaults guestSessionEnabled to true when missing or nullish', () => {
    assert.equal(extractGuestSessionEnabled(undefined), true);
    assert.equal(extractGuestSessionEnabled(null), true);
    assert.equal(extractGuestSessionEnabled({}), true);
    assert.equal(extractGuestSessionEnabled({ guestSessionEnabled: 'false' }), true);
  });

  it('reads explicit boolean guestSessionEnabled values accurately', () => {
    assert.equal(extractGuestSessionEnabled({ guestSessionEnabled: true }), true);
    assert.equal(extractGuestSessionEnabled({ guestSessionEnabled: false }), false);
  });

  it('allows guest access when ON and blocks with 403 and zero private fields when OFF', () => {
    assert.deepEqual(evaluateGuestAccessGate(true), { allowed: true });

    const blocked = evaluateGuestAccessGate(false);
    assert.equal(blocked.allowed, false);
    if (!blocked.allowed) {
      assert.equal(blocked.status, 403);
      assert.equal(blocked.body.code, 'GUEST_SESSION_DISABLED');
      assert.equal(blocked.body.guestSessionEnabled, false);
      assert.equal(blocked.body.error, GUEST_SESSION_PAUSED_MESSAGE);
      assert.deepEqual(Object.keys(blocked.body).sort(), [
        'code',
        'error',
        'guestSessionEnabled',
      ]);
    }
  });
});
