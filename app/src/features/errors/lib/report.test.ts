/// <reference types="node" />
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { reportOf } from './report';

const phone = { version: '0.2.0', system: 'iOS 26.1' };

/** An error as it's caught, with a stack like the engine's. */
function thrown(error: Error, stack: string[]) {
  error.stack = [`${error.name}: ${error.message}`, ...stack].join('\n');
  return { error };
}

const report = (failure: Parameters<typeof reportOf>[0]) => reportOf(failure, phone).split('\n');

describe('reportOf', () => {
  it('has the versions, the error and where it was thrown', () => {
    const failure = thrown(new TypeError("Cannot read property 'months' of undefined"), [
      '    at SpendingScreen (address at main.jsbundle:1:812345)',
      '    at renderWithHooks (address at main.jsbundle:1:203311)',
    ]);
    assert.deepEqual(report(failure), [
      'Domfin 0.2.0',
      'iOS 26.1',
      "TypeError: Cannot read property 'months' of undefined",
      'at SpendingScreen (address at main.jsbundle:1:812345)',
      'at renderWithHooks (address at main.jsbundle:1:203311)',
    ]);
  });

  it('keeps the first lines of a long stack', () => {
    const deep = thrown(new Error('deep'), Array.from({ length: 40 }, (_, i) => `    at f${i} (main.js:1:${i})`));
    assert.equal(report(deep).length, 3 + 8);
  });

  it('names the files without their folders, in every engine’s stack', () => {
    const failure = thrown(new Error('x'), [
      '    at onPress (address at /private/var/containers/Bundle/Application/0A1B/Domfin.app/main.jsbundle:1:77)',
      '    at onPress (http://localhost:8081/_expo/static/js/web/entry-0a1b.js:12:34)',
      'onPress@http://localhost:8081/index.js:10:20',
      'forEach@[native code]',
    ]);
    assert.deepEqual(report(failure).slice(3), [
      'at onPress (address at main.jsbundle:1:77)',
      'at onPress (entry-0a1b.js:12:34)',
      'onPress@index.js:10:20',
      'forEach@[native code]',
    ]);
  });

  it('covers the amounts and account numbers a message may quote, and leaves the code’s lines', () => {
    const failure = thrown(new Error('No balance for popular:savings:1234:DOP (RD$1,290.23, US$ 50), error 418'), [
      '    at balanceOf (main.jsbundle:1:4321)',
    ]);
    assert.deepEqual(report(failure).slice(2), [
      'Error: No balance for popular:savings:xxxx:DOP (RD$x,xxx.xx, US$ xx), error 418',
      'at balanceOf (main.jsbundle:1:4321)',
    ]);
  });

  it('takes the message only once, covered, even if it looks like a line of the stack', () => {
    const failure = thrown(new Error('at the bank@popular:1234\n    at 5678'), ['    at pay (main.jsbundle:1:9)']);
    assert.deepEqual(report(failure).slice(2), ['Error: at the bank@popular:xxxx at xxxx', 'at pay (main.jsbundle:1:9)']);
  });

  it('leaves out the owner’s name in a computer’s paths', () => {
    const detail = 'open /Users/ana/Library/Application Support/domfin-api/domfin.db: file is not a database (26)';
    assert.deepEqual(report({ data: 'damaged', detail }).slice(2), [
      'data: damaged',
      'open ~/Library/Application Support/domfin-api/domfin.db: file is not a database (26)',
    ]);
    assert.equal(report({ data: 'failed', detail: 'open C:\\Users\\Ana Paz\\domfin.db: locked' })[3], 'open ~\\domfin.db: locked');
    assert.equal(report({ data: 'failed', detail: 'open /home/ana/domfin.db: locked' })[3], 'open ~/domfin.db: locked');
  });

  it('says only the reason when there’s no detail', () => {
    assert.deepEqual(report({ data: 'engine' }), ['Domfin 0.2.0', 'iOS 26.1', 'data: engine']);
  });

  it('takes whatever was thrown, without spelling out an object', () => {
    assert.deepEqual(report({ error: 'Not today' }).slice(2), ['Error: Not today']);
    assert.deepEqual(report({ error: { merchant: 'Colmado', amount: 500 } }).slice(2), ['Error: thrown: object']);
    assert.deepEqual(report({ error: undefined }).slice(2), ['Error: thrown: undefined']);
  });

  it('keeps each line short, and a message in one', () => {
    const [, , message] = report({ error: new Error(`first\nsecond ${'a'.repeat(500)}`) });
    assert.ok(message.startsWith('Error: first second aaa'));
    assert.ok(message.length <= 241);
  });
});
