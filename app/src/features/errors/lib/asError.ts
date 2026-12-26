/** Anything can be thrown, even nothing, but a boundary tells a failure by its error, and a page needs one to show. */
export function asError(thrown: unknown): Error {
  if (thrown instanceof Error) return thrown;
  // An object may be the user's data: what kind of thing it was is enough.
  const error = new Error(typeof thrown === 'string' ? thrown : `thrown: ${typeof thrown}`);
  // This is where it was made, not where it was thrown.
  error.stack = '';
  return error;
}
