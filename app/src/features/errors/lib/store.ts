/** Why the user's database doesn't open, as domfin-api's `/store` says it. */
const reasons = ['newer', 'damaged', 'no_space', 'failed'] as const;
export type StoreReason = (typeof reasons)[number];

/** What `/store`, `/store/check` and `/store/replace` answer. */
export type StoreStatus = { status: 'ok' } | { status: 'failed'; reason: string; detail?: string };

/** What keeps the data from loading: the database, or on a phone the engine that reads it, which didn't start. */
export type StoreProblem = { reason: StoreReason | 'engine'; detail?: string };

/** How asking `/store` went: what it answered, an HTTP error, or nobody there. */
export type Asked = { answer: StoreStatus } | { httpStatus: number } | { silence: unknown };

/**
 * What to do after asking: the problem to show, none for the app as it is,
 * and whether to load the data again. `shown` is the problem on screen.
 */
export function afterAsking(
  shown: StoreProblem | null,
  asked: Asked,
  onPhone: boolean,
): { problem: StoreProblem | null; reload: boolean } {
  if ('answer' in asked) {
    const { answer } = asked;
    if (answer.status !== 'failed') return { problem: null, reload: true };
    // A reason this app doesn't know yet, from a newer domfin-api.
    const reason = reasons.find((known) => known === answer.reason) ?? 'failed';
    return { problem: { reason, detail: answer.detail }, reload: false };
  }
  if ('httpStatus' in asked) {
    // Replacing a database that opens by now: it's fine, and so is the data.
    if (asked.httpStatus === 409) return { problem: null, reload: true };
    // An older domfin-api has no /store. Any other error says nothing new about the data.
    return { problem: asked.httpStatus === 404 ? null : shown, reload: false };
  }
  // On the web it's just that domfin-api isn't running, which the screens say.
  if (!onPhone) return { problem: null, reload: false };
  const { silence } = asked;
  return {
    problem: { reason: 'engine', detail: silence instanceof Error ? silence.message : undefined },
    reload: false,
  };
}

/** What trying to open the data takes: asking `/store`, loading what every screen needs and, once there's data, all of it. */
type Means = {
  ask: () => Promise<Asked>;
  /** Loads the accounts and the ledger again, and says whether it could. */
  dataLoads: () => Promise<boolean>;
  reload: () => Promise<void>;
};

/**
 * Tries to open the data, or to replace it: what still keeps it from opening,
 * if anything, and whether there's data to go on with.
 */
export async function tryToOpen(shown: StoreProblem | null, onPhone: boolean, { ask, dataLoads, reload }: Means) {
  const found = afterAsking(shown, await ask(), onPhone);
  // A damaged database can still open and answer with what's readable, which
  // is better than a page in its place that only offers to start over.
  const opens = found.reload || (found.problem !== null && (await dataLoads()));
  if (opens) await reload();
  return { problem: opens ? null : found.problem, opens };
}

/** Whether to offer starting over: only when the file itself is the problem, and no update or free space would fix it. */
export const canStartOver = ({ reason }: StoreProblem) => reason === 'damaged' || reason === 'failed';
