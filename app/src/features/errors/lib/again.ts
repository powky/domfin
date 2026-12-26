/** A failure this soon (ms) after trying again is the same one: its page then says what else to do. */
const SOON = 5000;

let retriedAt = -Infinity;

/** The user tries again, from the page of a failure. */
export const markRetry = () => {
  retriedAt = Date.now();
};

/** For a page as it opens: whether trying again is what brought it back. */
export const failedAgain = () => Date.now() - retriedAt < SOON;
