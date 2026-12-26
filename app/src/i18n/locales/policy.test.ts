/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { policy as en } from './en/policy';
import { policy as es } from './es/policy';

/** Without line breaks: the document wraps its lines. */
const flat = (text: string) => text.replace(/\s+/g, ' ');

describe('the privacy policy', () => {
  const published = flat(readFileSync(new URL('../../../../PRIVACY.md', import.meta.url), 'utf8'));
  for (const [language, { policy }] of [
    ['es', es],
    ['en', en],
  ] as const) {
    it(`says the same in the app and in PRIVACY.md, which the App Store links to (${language})`, () => {
      const missing = [policy.title, policy.updated, ...Object.values(policy.sections).flatMap(({ title, body }) => [title, body])]
        .map(flat)
        .filter((text) => !published.includes(text));
      assert.deepEqual(missing, []);
    });
  }
});
