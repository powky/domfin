import { asError } from './asError';

/** What failed: an exception, or the data, which doesn't open. */
export type Failure = { error: unknown } | { data: string; detail?: string };

/** What's running: Domfin's version and the system under it. */
export type Running = { version: string; system: string };

/** How much of the stack goes in: where it failed and how it got there. */
const FRAMES = 8;
const LONGEST_LINE = 240;

/**
 * The details of a failure, for the user to read and share: the versions,
 * what failed and where in the code. Nothing of theirs goes in: what an
 * error says may quote an amount or an account, so its numbers are covered.
 */
export function reportOf(failure: Failure, { version, system }: Running): string {
  const what = 'data' in failure ? [`data: ${failure.data}`, failure.detail ?? ''] : linesOf(failure.error);
  return [`Domfin ${version}`, system, ...what.map(tidy)].filter(Boolean).join('\n');
}

/** "    at Screen (main.jsbundle:1:2)" in Hermes and Chrome, "Screen@index.js:1:2" in Safari and Firefox. */
const frame = /^\s*at .|^[^@]*@(?:\S+:\d+|\[native code\])$/;

/** Where the app is installed or served from, in a line of the stack: the file's name is enough. */
const folders = /(?:\w+:\/)?\/\S*\//g;

function linesOf(thrown: unknown): string[] {
  const { name, message, stack } = asError(thrown);
  const said = `${name}: ${message}`;
  // Hermes and Chrome start the stack with it.
  const after = (stack ?? '').replace(said, '');
  const frames = after.split('\n').filter((line) => frame.test(line));
  return [coverNumbers(said), ...frames.slice(0, FRAMES).map((line) => line.replace(folders, ''))];
}

/**
 * Amounts, and any number long enough to be from an account: "RD$500" is
 * "RD$xxx" and "popular:savings:1234" ends in "xxxx". A code, like 418, stays.
 */
const coverNumbers = (text: string) =>
  text.replace(/(\$\s?)?\d[\d.,]*/g, (number, symbol) =>
    symbol || number.replace(/\D/g, '').length > 3 ? number.replace(/\d/g, 'x') : number,
  );

/** On a computer, the path of the home folder has its owner's name. */
const home = /(?:\/(?:Users|home)\/|\b[A-Z]:\\Users\\)[^/\\\n]+(?=[/\\])/gi;

function tidy(line: string) {
  const text = line.trim().replace(/\s+/g, ' ').replace(home, '~');
  return text.length > LONGEST_LINE ? `${text.slice(0, LONGEST_LINE)}…` : text;
}
