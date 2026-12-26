import { asError } from './asError';

/**
 * The exceptions nobody catches, thrown outside what React draws: in a
 * button's handler, in a timer. React Native hands them to `ErrorUtils`,
 * whose own handler closes a release build. The one here keeps them for a
 * component to throw again as it draws (Uncaught), so they end where any
 * other failure of the app does: in its page, to start again from there.
 */
export type ErrorHandler = (error: unknown, isFatal?: boolean) => void;

/** The exception that stopped the app, until the user tries again. */
let caught: Error | null = null;
/** Whoever can show it: before the app's first screen, nobody. */
const listeners = new Set<() => void>();

export const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const getCaught = () => caught;

function set(next: Error | null) {
  caught = next;
  listeners.forEach((listener) => listener());
}

/** Stops the app at an exception. The first one stays: those after it tend to come from it. */
export function stopAt(error: unknown) {
  if (!caught) set(asError(error));
}

/** Lets the app go on. */
export function goOn() {
  if (caught) set(null);
}

/**
 * A handler to put before `previous`, which still gets what isn't fatal, and
 * whatever is thrown before the app's first screen: with nobody to show it,
 * the app would hang on its splash screen.
 */
export const handlerBefore =
  (previous: ErrorHandler): ErrorHandler =>
  (error, isFatal) => {
    if (!isFatal || listeners.size === 0) {
      previous(error, isFatal);
      return;
    }
    // In the device's log, like the one it takes the place of.
    console.error(error);
    stopAt(error);
  };

/**
 * Starts catching them on iOS and Android, in a release build. While
 * developing, React Native's own handler stays: LogBox says more.
 *
 * In React Native 0.86, once the bundle has loaded, whatever the native side
 * runs and throws ends in `ErrorUtils.reportFatalError` (JsErrorHandler.cpp).
 * Its `useAlwaysAvailableJSErrorHandling` flag, off so far, would skip it.
 */
export function catchUncaught() {
  if (!__DEV__) ErrorUtils.setGlobalHandler(handlerBefore(ErrorUtils.getGlobalHandler()));
}
