/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { answered, asked, changed, covered, left, opened, parseSettings, returned, type Lock } from './lock';

const MINUTE = 60_000;
const NOW = 1_800_000_000_000;

/** In the app, past the lock. */
const inside = (delay: Lock['delay']) => answered(asked(opened({ on: true, delay })), true);

describe('the lock', () => {
  it('opens locked and asks on its own, whatever the delay', () => {
    for (const delay of [0, 15] as const) {
      const lock = opened({ on: true, delay });
      assert.ok(lock.locked && lock.ask && covered(lock));
    }
  });

  it('lets them in once it was them, and keeps it closed when it wasn’t', () => {
    const lock = opened({ on: true, delay: 0 });
    assert.ok(!covered(answered(asked(lock), true)));
    const refused = answered(asked(lock), false);
    assert.ok(refused.locked);
    assert.ok(!refused.ask, 'after a cancel it waits for a tap, or it would ask forever');
  });

  it('does nothing while it’s off', () => {
    const lock = opened({ on: false, delay: 0 });
    assert.ok(!covered(lock));
    assert.equal(left(lock, NOW), lock);
    assert.equal(returned(lock, NOW + MINUTE), lock);
  });

  it('with no delay, locks as the app leaves', () => {
    const away = left(inside(0), NOW);
    assert.ok(away.locked);
    const back = returned(away, NOW + 1);
    assert.ok(back.locked && back.ask);
  });

  it('with a delay, covers the app while it’s away and locks only after it', () => {
    const away = left(inside(5), NOW);
    assert.ok(covered(away) && !away.locked);
    assert.ok(!covered(returned(away, NOW + 5 * MINUTE - 1)));
    const late = returned(away, NOW + 5 * MINUTE);
    assert.ok(late.locked && late.ask);
  });

  it('locks when the clock went back', () => {
    assert.ok(returned(left(inside(15), NOW), NOW - MINUTE).locked);
  });

  it('counts from when it left, not from the last time it was told', () => {
    const away = left(left(inside(1), NOW), NOW + MINUTE);
    assert.ok(returned(away, NOW + MINUTE).locked);
  });

  it('isn’t fooled by its own prompt taking the app off the screen', () => {
    const asking = asked(opened({ on: true, delay: 0 }));
    const prompted = left(asking, NOW);
    assert.ok(!covered(returned(answered(prompted, true), NOW + MINUTE)), 'the answer comes first');
    assert.ok(!covered(answered(returned(prompted, NOW + MINUTE), true)), 'the app comes back first');
  });

  it('asks again on its own after they left with the prompt up', () => {
    const asking = asked(opened({ on: true, delay: 5 }));
    // iOS takes its prompt down and then the app is out, or the other way around.
    const back = returned(left(answered(asking, false), NOW), NOW + 1);
    assert.ok(back.locked && back.ask);
    const behind = returned(answered(left(asking, NOW), false, true), NOW + 1);
    assert.ok(behind.locked && behind.ask);
    assert.ok(!answered(asking, true, true).ask, 'not once they’re in');
  });

  it('locks when they leave with a prompt from Settings up, whatever becomes of it', () => {
    const away = left(asked(inside(0)), NOW);
    assert.ok(away.locked);
    assert.ok(returned(answered(away, false), NOW + 1).locked, 'it was taken down');
    assert.ok(returned(away, NOW + 1).locked, 'nobody answered it');
  });

  it('gives an errand of its own time to come back', () => {
    const away = left(inside(0), NOW, true);
    assert.ok(covered(away) && !away.locked);
    assert.ok(!covered(returned(away, NOW + MINUTE)));
    assert.ok(returned(away, NOW + 2 * MINUTE).locked);
    assert.ok(!covered(returned(left(inside(15), NOW, true), NOW + 14 * MINUTE)), 'never less than the delay');
  });

  it('stays open when it’s turned on, off or changed from inside', () => {
    const lock = changed(opened({ on: false, delay: 0 }), { on: true, delay: 0 });
    assert.ok(lock.on && !covered(lock));
    assert.ok(!covered(changed(lock, { on: true, delay: 15 })));
    assert.ok(left(lock, NOW).locked);
    assert.ok(!covered(left(changed(lock, { on: false, delay: 0 }), NOW)));
  });

  it('isn’t opened by a change that finishes saving after they left', () => {
    const away = left(inside(0), NOW);
    const back = returned(changed(away, { on: true, delay: 15 }), NOW + 1);
    assert.ok(back.locked && back.ask);
  });
});

describe('what was saved', () => {
  it('is read back', () => {
    assert.deepEqual(parseSettings(JSON.stringify({ on: true, delay: 5 })), { on: true, delay: 5 });
  });

  it('is nothing when there’s nothing, or it makes no sense', () => {
    for (const saved of [null, '', 'true', '{}', '{"delay":5}', '{']) assert.equal(parseSettings(saved), null);
  });

  it('keeps the lock on with a delay it doesn’t know', () => {
    assert.deepEqual(parseSettings('{"on":true,"delay":90}'), { on: true, delay: 0 });
  });
});
