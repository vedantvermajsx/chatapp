import { toast as sonner } from 'sonner';

/**
 * App-wide toast wrapper (drop-in for `import { toast } from 'sonner'`).
 *
 * Two jobs:
 *  1. After the session dies (HTTP 498) every in-flight request fails at once and each call
 *     site toasts its own error. For a short window we swallow error/warning toasts so the
 *     user sees exactly one "session expired" notice instead of a pile.
 *  2. Identical messages fired close together are collapsed into one.
 */

const EXPIRY_QUIET_MS = 8000;
const DEDUPE_MS = 2500;

let quietUntil = 0;
const recent = new Map();

export const SESSION_TOAST_ID = 'session-expired';

/** Call when the session is declared dead. */
export const markSessionExpired = () => {
  quietUntil = Date.now() + EXPIRY_QUIET_MS;
};

/** Call when the user starts a new login/registration so real errors show again. */
export const clearSessionExpired = () => {
  quietUntil = 0;
};

const isQuiet = () => Date.now() < quietUntil;

const isDuplicate = (type, message) => {
  if (typeof message !== 'string') return false;
  const key = `${type}:${message}`;
  const now = Date.now();
  const last = recent.get(key);
  recent.set(key, now);
  if (recent.size > 50) {
    for (const [k, t] of recent) if (now - t > DEDUPE_MS) recent.delete(k);
  }
  return last !== undefined && now - last < DEDUPE_MS;
};

const guarded = (type, { quietable }) => (message, options) => {
  if (quietable && isQuiet()) return undefined;
  if (isDuplicate(type, message)) return undefined;
  const opts = typeof message === 'string' && !options?.id ? { ...options, id: message } : options;
  return sonner[type](message, opts);
};

const toast = (message, options) => {
  if (isDuplicate('default', message)) return undefined;
  return sonner(message, options);
};

Object.assign(toast, sonner, {
  error: guarded('error', { quietable: true }),
  warning: guarded('warning', { quietable: true }),
  info: guarded('info', { quietable: false }),
  success: guarded('success', { quietable: false }),
});

export { toast };
export default toast;
