/// <reference types="node" />
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

const app = new URL('../../../app/', import.meta.url);
const read = (file: string) => readFileSync(new URL(file, app), 'utf8');

describe('the routes', () => {
  // A layout isn't a screen: what fails in one takes the whole app, and the root layout answers for it.
  const screens = readdirSync(new URL('(app)/', app), { recursive: true, encoding: 'utf8' })
    .map((file) => `(app)/${file.replaceAll('\\', '/')}`)
    .filter((file) => file.endsWith('.tsx') && !file.endsWith('_layout.tsx'));

  it('export the error page of a screen, so one that fails leaves the rest of the app within reach', () => {
    assert.ok(screens.length > 0);
    const missing = screens.filter((file) => !/^export \{ ErrorBoundary \} from '@\/features\/errors';$/m.test(read(file)));
    assert.deepEqual(missing, []);
  });

  it('have the page of the whole app above them, in the root layout', () => {
    const layout = read('_layout.tsx');
    assert.match(layout, /^export \{ AppErrorBoundary as ErrorBoundary \};$/m);
    assert.match(layout, /<Uncaught \/>/);
  });
});
