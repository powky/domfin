import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { openingPreset } from './openingPreset';

describe('openingPreset', () => {
  it('opens with the last 6 months while the year is younger', () => {
    assert.equal(openingPreset('2027-01'), 'last6');
    assert.equal(openingPreset('2027-05'), 'last6');
  });

  it('opens with the year so far once it covers at least as much', () => {
    assert.equal(openingPreset('2027-06'), 'ytd');
    assert.equal(openingPreset('2026-12'), 'ytd');
  });
});
