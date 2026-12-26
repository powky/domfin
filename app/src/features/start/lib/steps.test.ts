/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stepsFor, type Setup } from './steps';

const setup: Setup = { statements: true, movements: true, backedUp: false, locked: false, fixedCosts: false };
const ids = (change: Partial<Setup>) => stepsFor({ ...setup, ...change }).map((step) => step.id);

describe('the first steps', () => {
  it('start by keeping the data safe', () => {
    assert.deepEqual(ids({}), ['backups', 'lock', 'budget']);
  });

  it('ask for the first movement when the accounts are kept by hand', () => {
    assert.deepEqual(ids({ statements: false, movements: false }), ['movement', 'backups', 'lock']);
  });

  it('leave out what the device can’t do', () => {
    assert.deepEqual(ids({ locked: null }), ['backups', 'budget']);
    assert.deepEqual(ids({ backedUp: null, locked: null }), ['budget']);
  });

  it('know which ones are done', () => {
    const steps = stepsFor({ ...setup, backedUp: true, fixedCosts: true });
    assert.deepEqual(
      steps.filter((step) => step.done).map((step) => step.id),
      ['backups', 'budget'],
    );
  });
});
