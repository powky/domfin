/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';

import { afterAsking, canStartOver, tryToOpen, type Asked, type StoreProblem } from './store';

const PHONE = true;
const WEB = false;
const nothing = { problem: null, reload: false };
const reload = { problem: null, reload: true };

const damaged: StoreProblem = { reason: 'damaged', detail: 'database disk image is malformed (11)' };
const failed = (reason: string, detail?: string) => ({ answer: { status: 'failed' as const, reason, detail } });
const silence = { silence: new TypeError('Network request failed') };

describe('afterAsking', () => {
  it('loads the data again when it opens, on the first try or from the page', () => {
    for (const shown of [null, damaged]) {
      assert.deepEqual(afterAsking(shown, { answer: { status: 'ok' } }, PHONE), reload);
      assert.deepEqual(afterAsking(shown, { answer: { status: 'ok' } }, WEB), reload);
    }
  });

  it('shows why the data doesn’t open, with what domfin-api says about it', () => {
    for (const reason of ['newer', 'damaged', 'no_space', 'failed'] as const) {
      assert.deepEqual(afterAsking(null, failed(reason, 'detail'), WEB), {
        problem: { reason, detail: 'detail' },
        reload: false,
      });
    }
  });

  it('changes the page when trying again finds another reason', () => {
    assert.equal(afterAsking(damaged, failed('no_space'), PHONE).problem?.reason, 'no_space');
  });

  it('takes a reason it doesn’t know for one with no better explanation', () => {
    assert.equal(afterAsking(null, failed('locked'), PHONE).problem?.reason, 'failed');
  });

  it('leaves the screens as they are when domfin-api is older and has no /store', () => {
    assert.deepEqual(afterAsking(null, { httpStatus: 404 }, WEB), nothing);
    assert.deepEqual(afterAsking(null, { httpStatus: 404 }, PHONE), nothing);
  });

  it('learns nothing from any other error: no page appears for it, and the one shown stays', () => {
    assert.deepEqual(afterAsking(null, { httpStatus: 500 }, PHONE), nothing);
    assert.deepEqual(afterAsking(damaged, { httpStatus: 500 }, PHONE), { problem: damaged, reload: false });
  });

  it('loads the data again when replacing it wasn’t needed after all', () => {
    assert.deepEqual(afterAsking(damaged, { httpStatus: 409 }, PHONE), reload);
  });

  it('says the engine didn’t start when nothing answers on a phone', () => {
    assert.deepEqual(afterAsking(null, silence, PHONE), {
      problem: { reason: 'engine', detail: 'Network request failed' },
      reload: false,
    });
    assert.deepEqual(afterAsking(null, { silence: 'boom' }, PHONE).problem, { reason: 'engine', detail: undefined });
  });

  it('shows no page when nothing answers on the web: domfin-api isn’t running, and the screens say so', () => {
    assert.deepEqual(afterAsking(null, silence, WEB), nothing);
    assert.deepEqual(afterAsking(damaged, silence, WEB), nothing);
  });
});

describe('tryToOpen', () => {
  /** Tries on a phone, from the page of a damaged database, and says what it took. */
  async function tried(asked: Asked, accountsLoad: boolean) {
    const load = mock.fn(async () => accountsLoad);
    const reload = mock.fn(async () => undefined);
    const result = await tryToOpen(damaged, PHONE, { ask: async () => asked, accountsLoad: load, reload });
    return { ...result, askedForAccounts: load.mock.callCount(), reloaded: reload.mock.callCount() };
  }

  it('goes on with the data once it opens', async () => {
    for (const fine of [{ answer: { status: 'ok' as const } }, { httpStatus: 409 }]) {
      assert.deepEqual(await tried(fine, true), { problem: null, opens: true, askedForAccounts: 0, reloaded: 1 });
    }
  });

  it('keeps the page while the accounts don’t load either', async () => {
    assert.deepEqual(await tried(failed('damaged', damaged.detail), false), {
      problem: damaged,
      opens: false,
      askedForAccounts: 1,
      reloaded: 0,
    });
  });

  it('goes on with what can still be read of a damaged one', async () => {
    assert.deepEqual(await tried(failed('damaged'), true), { problem: null, opens: true, askedForAccounts: 1, reloaded: 1 });
  });

  it('has nothing to go on with when domfin-api has no /store', async () => {
    assert.deepEqual(await tried({ httpStatus: 404 }, true), { problem: null, opens: false, askedForAccounts: 0, reloaded: 0 });
  });
});

describe('canStartOver', () => {
  it('is only for a file that won’t open: an update, more space or the app starting would fix the rest', () => {
    const offered = (['newer', 'damaged', 'no_space', 'failed', 'engine'] as const).filter((reason) => canStartOver({ reason }));
    assert.deepEqual(offered, ['damaged', 'failed']);
  });
});
