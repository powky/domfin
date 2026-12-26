/// <reference types="node" />
import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { getCaught, goOn, handlerBefore, subscribe } from './uncaught';

/** React Native's handler, and ours before it. */
function handlers() {
  const previous = mock.fn();
  return { previous, handle: handlerBefore(previous) };
}

describe('handlerBefore', () => {
  const log = mock.method(console, 'error', () => undefined);
  let unmount: (() => void) | undefined;
  /** Puts the app on screen, with something listening like Uncaught; answers how many times it was told. */
  const mount = () => {
    const told = mock.fn();
    unmount = subscribe(told);
    return () => told.mock.callCount();
  };
  afterEach(() => {
    goOn();
    unmount?.();
    unmount = undefined;
    log.mock.resetCalls();
  });

  it('keeps the app open and shows the exception, which React Native doesn’t hear about', () => {
    const { previous, handle } = handlers();
    const told = mount();
    const error = new Error('boom');
    handle(error, true);
    assert.equal(getCaught(), error);
    assert.equal(told(), 1);
    assert.equal(previous.mock.callCount(), 0);
    assert.equal(log.mock.callCount(), 1, 'it’s in the log all the same');
  });

  it('leaves what isn’t fatal to React Native', () => {
    const { previous, handle } = handlers();
    mount();
    const error = new Error('soft');
    handle(error, false);
    handle(error);
    assert.equal(getCaught(), null);
    assert.deepEqual(previous.mock.calls.map((call) => call.arguments), [[error, false], [error, undefined]]);
  });

  it('leaves to React Native what’s thrown before the first screen, or once it’s gone', () => {
    const { previous, handle } = handlers();
    const early = new Error('early');
    handle(early, true);
    mount();
    unmount?.();
    handle(early, true);
    assert.equal(getCaught(), null);
    assert.deepEqual(previous.mock.calls.map((call) => call.arguments), [[early, true], [early, true]]);
  });

  it('shows the first of several, and catches again after going on', () => {
    const { handle } = handlers();
    const told = mount();
    const [first, second, third] = ['first', 'second', 'third'].map((message) => new Error(message));
    handle(first, true);
    handle(second, true);
    assert.equal(getCaught(), first);
    assert.equal(told(), 1);
    goOn();
    assert.equal(getCaught(), null);
    handle(third, true);
    assert.equal(getCaught(), third);
    assert.equal(told(), 3);
  });

  it('makes an error of anything thrown, nothing included, for the page to have one', () => {
    const { handle } = handlers();
    mount();
    for (const [thrown, message] of [['text', 'text'], [undefined, 'thrown: undefined'], [{ amount: 500 }, 'thrown: object']]) {
      handle(thrown, true);
      assert.ok(getCaught() instanceof Error);
      assert.equal(getCaught()?.message, message);
      goOn();
    }
  });
});
