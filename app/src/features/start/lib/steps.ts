/** What's worth setting up in the first days, apart from React Native so it can be tested. */
export type StepId = 'movement' | 'backups' | 'lock' | 'budget';
export type Step = { id: StepId; done: boolean };

export type Setup = {
  /** Some account comes from a statement; without any, they keep them all by hand. */
  statements: boolean;
  movements: boolean;
  /** Null where this device can't. */
  backedUp: boolean | null;
  locked: boolean | null;
  fixedCosts: boolean;
};

/** The steps in the order they matter, done or not: only the ones that make sense for what they have. */
export function stepsFor({ statements, movements, backedUp, locked, fixedCosts }: Setup): Step[] {
  return [
    ...(statements ? [] : [{ id: 'movement', done: movements } as const]),
    ...(backedUp === null ? [] : [{ id: 'backups', done: backedUp } as const]),
    ...(locked === null ? [] : [{ id: 'lock', done: locked } as const]),
    // What repeats shows in statements.
    ...(statements ? [{ id: 'budget', done: fixedCosts } as const] : []),
  ];
}
